import type http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import { adminAuth } from "./src/lib/firebase-admin.ts";
import { aiQuotaGuardsEnabled, reserveAiRequest, settleAiRequest } from "./src/ai-quota.ts";

const ALLOWED_VOICES = new Set(["Zephyr", "Puck", "Charon", "Kore", "Fenrir"]);
const LIVE_MODEL = "gemini-3.8-live";
const MAX_LIVE_STARTS_PER_WINDOW = 4;
const LIVE_START_WINDOW_MS = 10 * 60 * 1000;
const liveStartsByUid = new Map<string, number[]>();
const activeLiveUids = new Set<string>();

function getApiKey(): string {
  // Keep provider credentials server-only; never read a VITE_ client-build variable.
  return (process.env.GEMINI_API_KEY || "").trim();
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function localizedLiveError(code: string, lang: string, rawMsg = ""): string {
  const pick = (ar: string, en: string, fr: string) => (lang === "ar" ? ar : lang === "fr" ? fr : en);
  if (code === "MISSING_API_KEY") {
    return pick(
      "خدمة الصوت المباشر غير مهيأة على الخادم.",
      "Live Voice is not configured on the server.",
      "La voix en direct n'est pas configurée sur le serveur."
    );
  }
  if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
    return pick(
      "فشلت مصادقة خدمة الصوت المباشر.",
      "Live Voice provider authentication failed.",
      "Échec d'authentification du service vocal."
    );
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
    return pick(
      "تم بلوغ حد الاستخدام المؤقت للصوت المباشر. حاول لاحقًا.",
      "Live Voice usage limit reached. Please try again later.",
      "Limite d'utilisation de la voix en direct atteinte. Réessayez plus tard."
    );
  }
  return (
    rawMsg.slice(0, 260) ||
    pick(
      "تعذر الاتصال بجلسة المحادثة الصوتية المباشرة.",
      "Could not connect to the Live Voice session.",
      "Impossible de se connecter à la session vocale."
    )
  );
}

function buildLiveSystemInstruction(lang: string, field: string, sourceTitle: string): string {
  const targetLang = lang === "ar" ? "Arabic" : lang === "fr" ? "French" : "English";
  return [
    "You are the 7Salah Scholar Live Academic Voice Tutor (المعلّم والباحث الصوتي الذكي), speaking directly in real time with a university student or researcher.",
    `Respond concisely and naturally for spoken conversation in ${targetLang} unless the speaker addresses you in another language, in which case match their language seamlessly.`,
    "Keep spoken explanations clear, structured, and engaging (2-5 concise sentences per turn unless asked for a detailed deep dive), pausing naturally so the student can interrupt or ask follow-up questions.",
    field ? `Current academic discipline focus: ${field}.` : "",
    sourceTitle ? `The student currently has this attached reference source open: "${sourceTitle}". Refer to it accurately when asked.` : "",
    "Academic rigor: never fabricate DOIs, author names, or exact quotes from memory; clearly note if a detail needs verification against a primary reference."
  ]
    .filter(Boolean)
    .join(" ");
}

export function createLiveVoiceWss(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  wss.on("connection", async (ws: WebSocket, req: http.IncomingMessage) => {
    let lang = "ar";
    let voice = "Zephyr";
    let field = "";
    let sourceTitle = "";

    try {
      const u = new URL(req.url || "/ws-live", "http://localhost");
      lang = (u.searchParams.get("lang") || "ar").slice(0, 8);
      const reqVoice = u.searchParams.get("voice") || "Zephyr";
      voice = ALLOWED_VOICES.has(reqVoice) ? reqVoice : "Zephyr";
      field = (u.searchParams.get("field") || "").trim().slice(0, 80);
      sourceTitle = (u.searchParams.get("sourceTitle") || "").trim().slice(0, 160);
    } catch {}

    let session: any = null;
    let closed = false;
    let readySent = false;
    let authenticatedUid: string | null = null;
    let quotaRequestId: string | null = null;
    let quotaSettled = false;
    let quotaSettlementPromise: Promise<void> | null = null;
    let liveSessionStarted = false;
    let liveConnectPending = false;
    const settleLiveQuota = async (success: boolean) => {
      if (!authenticatedUid || !quotaRequestId || quotaSettled) return;
      if (quotaSettlementPromise) return quotaSettlementPromise;
      quotaSettlementPromise = settleAiRequest(authenticatedUid, quotaRequestId, success)
        .then(() => { quotaSettled = true; })
        .finally(() => { quotaSettlementPromise = null; });
      return quotaSettlementPromise;
    };
    let authenticating = false;
    let authTimer: ReturnType<typeof setTimeout> | undefined;

    const closeAll = () => {
      if (closed) return;
      closed = true;
      if (authTimer) clearTimeout(authTimer);
      if (authenticatedUid) activeLiveUids.delete(authenticatedUid);
      // A provider connection is in flight: defer settlement until its outcome is known.
      if (!liveConnectPending) {
        void settleLiveQuota(liveSessionStarted).catch((error) => console.error("[live-voice] quota settlement failed:", error));
      }
      try {
        session?.close?.();
      } catch {}
      session = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        try {
          ws.close();
        } catch {}
      }
    };

    const sendReady = () => {
      if (readySent || closed) return;
      readySent = true;
      sendJson(ws, { type: "ready", model: LIVE_MODEL, voice });
    };

    const connectLiveSession = async () => {
      const apiKey = getApiKey();
      if (!apiKey) {
        sendJson(ws, {
          type: "error",
          code: "MISSING_API_KEY",
          message: localizedLiveError("MISSING_API_KEY", lang)
        });
        closeAll();
        return;
      }

      liveConnectPending = true;
      try {
        const connectWithVersion = async (apiVersion: "v1beta" | "v1alpha") => {
          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
              apiVersion,
              headers: { "User-Agent": "aistudio-build" }
            }
          });

          return await ai.live.connect({
            model: LIVE_MODEL,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voice }
                }
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction: buildLiveSystemInstruction(lang, field, sourceTitle)
            },
            callbacks: {
              onopen: () => {
                // Wait until ai.live.connect() resolves and assigns session before ready.
              },
              onmessage: (message: any) => {
                if (closed) return;
                const sc = message?.serverContent;
                if (!sc) return;

                if (sc.interrupted) sendJson(ws, { type: "interrupted" });
                if (sc.inputTranscription?.text) {
                  sendJson(ws, { type: "inputTranscript", text: String(sc.inputTranscription.text).slice(0, 6000) });
                }
                if (sc.outputTranscription?.text) {
                  sendJson(ws, { type: "outputTranscript", text: String(sc.outputTranscription.text).slice(0, 6000) });
                }

                const parts = sc.modelTurn?.parts;
                if (Array.isArray(parts)) {
                  for (const part of parts) {
                    if (part?.inlineData?.data) {
                      sendJson(ws, {
                        type: "audio",
                        data: part.inlineData.data,
                        mimeType: part.inlineData.mimeType || "audio/pcm;rate=24000"
                      });
                    }
                  }
                }
                if (sc.turnComplete) sendJson(ws, { type: "turnComplete" });
              },
              onerror: (err: any) => {
                const msgText = String(err?.message || err || "");
                console.error("[live-voice] Gemini Live error:", msgText);
                if (!closed) {
                  sendJson(ws, {
                    type: "error",
                    code: "LIVE_ERROR",
                    message: localizedLiveError("LIVE_ERROR", lang, msgText)
                  });
                }
              },
              onclose: (ev: any) => {
                if (!closed) {
                  sendJson(ws, {
                    type: "ended",
                    reason: ev?.reason ? String(ev.reason).slice(0, 160) : ""
                  });
                  closeAll();
                }
              }
            }
          });
        };

        try {
          session = await connectWithVersion("v1beta");
        } catch (betaErr: any) {
          if (closed) {
            liveConnectPending = false;
            await settleLiveQuota(false).catch((quotaError) => console.error("[live-voice] quota release after closed provider connect failed:", quotaError));
            return;
          }
          console.warn("[live-voice] v1beta connect failed, trying v1alpha:", betaErr?.message || betaErr);
          session = await connectWithVersion("v1alpha");
        }

        // The provider session has started: count one unit even if the client closes immediately.
        liveConnectPending = false;
        liveSessionStarted = true;
        try {
          await settleLiveQuota(true);
        } catch (quotaError) {
          // Keep the reservation counted; do not refund a session that already started.
          console.error("[live-voice] quota commit failed after session start:", quotaError);
        }
        if (closed) {
          try { session?.close?.(); } catch {}
          session = null;
          return;
        }
        sendReady();
      } catch (err: any) {
        liveConnectPending = false;
        if (!liveSessionStarted) {
          await settleLiveQuota(false).catch((quotaError) => console.error("[live-voice] quota release failed:", quotaError));
        }
        const msgText = String(err?.message || err || "");
        console.error("[live-voice] failed to open Gemini Live session:", msgText);
        sendJson(ws, {
          type: "error",
          code: "CONNECT_FAILED",
          message: localizedLiveError("CONNECT_FAILED", lang, msgText)
        });
        closeAll();
      }
    };

    if (!aiQuotaGuardsEnabled()) {
      // Guards dormant: previous open behavior until flag + client auth ship.
      authenticatedUid = "flag-off";
      void connectLiveSession();
    }
    // No Gemini session is created until a verified Firebase identity is supplied.
    authTimer = setTimeout(() => {
      if (aiQuotaGuardsEnabled() && !authenticatedUid) {
        sendJson(ws, { type: "error", code: "AUTH_REQUIRED", message: "Authentication required." });
        closeAll();
      }
    }, 10_000);

    ws.on("message", async (raw) => {
      let msg: Record<string, any>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== "string") return;

      if (!authenticatedUid) {
        if (authenticating || msg.type !== "auth") return;
        const token = typeof msg.token === "string" ? msg.token.trim().slice(0, 6000) : "";
        if (!token) {
          sendJson(ws, { type: "error", code: "AUTH_REQUIRED", message: "Authentication required." });
          closeAll();
          return;
        }

        authenticating = true;
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          if (closed) return;
          const uid = decoded.uid;
          // Set the verified UID before reserving so closeAll() can always refund
          // a reservation if a later concurrency/rate-limit check rejects the session.
          authenticatedUid = uid;
          const quota = await reserveAiRequest(uid, "live_voice");
          if (!quota.reservation.allowed) {
            sendJson(ws, { type: "error", code: "AI_QUOTA_EXHAUSTED", message: "AI quota exhausted." });
            closeAll();
            return;
          }
          quotaRequestId = quota.requestId;
          // The socket may close while the reservation RPC is in flight.
          // Release immediately rather than starting a provider session for a closed client.
          if (closed) {
            await settleLiveQuota(false).catch((quotaError) => console.error("[live-voice] quota release after early close failed:", quotaError));
            return;
          }
          const now = Date.now();
          const recent = (liveStartsByUid.get(uid) || []).filter((stamp) => now - stamp < LIVE_START_WINDOW_MS);
          if (activeLiveUids.has(uid) || recent.length >= MAX_LIVE_STARTS_PER_WINDOW) {
            sendJson(ws, {
              type: "error",
              code: "LIVE_SESSION_LIMIT",
              message: "Live Voice session limit reached. Please try again later."
            });
            closeAll();
            return;
          }

          recent.push(now);
          liveStartsByUid.set(uid, recent);
          authenticatedUid = uid;
          activeLiveUids.add(uid);
          if (authTimer) clearTimeout(authTimer);
          await connectLiveSession();
        } catch {
          sendJson(ws, { type: "error", code: "INVALID_AUTH", message: "Invalid authentication token." });
          closeAll();
        } finally {
          authenticating = false;
        }
        return;
      }

      if (msg.type === "end") {
        closeAll();
        return;
      }
      if (!session || closed) return;

      if (msg.type === "audio" && typeof msg.data === "string" && msg.data.length > 0 && msg.data.length <= 48 * 1024) {
        try {
          session.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" }
          });
        } catch (err: any) {
          console.warn("[live-voice] sendRealtimeInput(audio) failed:", err?.message || err);
        }
        return;
      }

      if ((msg.type === "text" || msg.type === "context") && typeof msg.text === "string" && msg.text.trim()) {
        try {
          session.sendClientContent({
            turns: [{ role: "user", parts: [{ text: msg.text.trim().slice(0, 6000) }] }],
            turnComplete: msg.type === "text"
          });
        } catch (err: any) {
          console.warn("[live-voice] sendClientContent failed:", err?.message || err);
        }
      }
    });

    ws.on("close", closeAll);
    ws.on("error", closeAll);
  });

  return wss;
}
