import { getFreshIdToken } from "./firebase";

/**
 * Live Voice (/ws-live) client.
 *
 * Auth contract with live-voice.ts: when AI quota guards are enabled, the
 * server creates no Gemini session until the first message it receives is
 * { type: "auth", token: <Firebase ID token> } (within 10s of connecting);
 * any other pre-auth message is ignored. When guards are disabled the server
 * ignores the auth message and starts the session immediately, so always
 * sending auth first is safe in both modes.
 *
 * The token is fetched before the socket opens: a signed-out user gets a
 * clear Arabic error instead of a silently dropped connection, and no
 * socket (or quota reservation) is created for them. Outbound audio/text is
 * queued until the server reports "ready", so nothing is sent before the
 * session exists. Tokens are never logged.
 */

export interface LiveVoiceCallbacks {
  onReady?: (info: { model: string; voice: string }) => void;
  onAudio?: (data: string, mimeType: string) => void;
  onInputTranscript?: (text: string) => void;
  onOutputTranscript?: (text: string) => void;
  onInterrupted?: () => void;
  onTurnComplete?: () => void;
  onEnded?: (reason: string) => void;
  onError?: (code: string, message: string) => void;
  onClose?: () => void;
}

export interface LiveVoiceConnectOptions {
  lang?: string;
  voice?: string;
  field?: string;
  sourceTitle?: string;
  /** Full ws(s) URL override; defaults to <api origin>/ws-live with query params. */
  url?: string;
  /** Injectable for tests; defaults to the current Firebase user's ID token. */
  tokenProvider?: () => Promise<string | null>;
  /** Injectable for tests; defaults to the browser WebSocket. */
  webSocketFactory?: (url: string) => WebSocket;
}

export class LiveVoiceAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "LiveVoiceAuthError";
    this.code = code;
  }
}

const SIGN_IN_REQUIRED_AR =
  "سجّل دخولك أولًا لاستعمال المحادثة الصوتية المباشرة.";

function arabicServerError(code: string, fallback: string): string {
  switch (code) {
    case "AUTH_REQUIRED":
    case "INVALID_AUTH":
      return "انتهت جلستك أو تعذر التحقق من هويتك. سجّل دخولك من جديد ثم حاول مرة أخرى.";
    case "AI_QUOTA_EXHAUSTED":
      return "بلغت حدّ استعمال الذكاء الاصطناعي المتاح لك حاليًا. حاول لاحقًا.";
    case "LIVE_SESSION_LIMIT":
      return "بلغت حدّ جلسات الصوت المباشر المؤقت. انتظر قليلًا ثم حاول من جديد.";
    default:
      return fallback || "تعذر الاتصال بجلسة المحادثة الصوتية المباشرة.";
  }
}

function defaultLiveVoiceUrl(options: LiveVoiceConnectOptions): string {
  const params = new URLSearchParams();
  if (options.lang) params.set("lang", options.lang);
  if (options.voice) params.set("voice", options.voice);
  if (options.field) params.set("field", options.field);
  if (options.sourceTitle) params.set("sourceTitle", options.sourceTitle);
  const query = params.toString() ? `?${params.toString()}` : "";

  // Same convention as src/lib/swrFetch.ts: VITE_API_BASE points at the
  // backend origin on static hosting; otherwise the page origin serves /ws-live.
  const apiBase = String(import.meta.env.VITE_API_BASE || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(apiBase)) {
    return `${apiBase.replace(/^http/i, "ws")}/ws-live${query}`;
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws-live${query}`;
}

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private ready = false;
  private closedByUser = false;
  private outboundQueue: string[] = [];
  private callbacks: LiveVoiceCallbacks;

  constructor(callbacks: LiveVoiceCallbacks = {}) {
    this.callbacks = callbacks;
  }

  get isReady(): boolean {
    return this.ready;
  }

  /**
   * Fetches the Firebase ID token, opens the socket, sends auth as the very
   * first message, and resolves once the server reports the session ready.
   * Rejects with LiveVoiceAuthError (Arabic message) when signed out or when
   * the server refuses authentication/quota before ready.
   */
  async connect(options: LiveVoiceConnectOptions = {}): Promise<void> {
    if (this.ws) throw new LiveVoiceAuthError("ALREADY_CONNECTED", "جلسة الصوت المباشر مفتوحة أصلًا.");

    const tokenProvider = options.tokenProvider ?? (() => getFreshIdToken());
    const token = await tokenProvider().catch(() => null);
    if (!token) {
      throw new LiveVoiceAuthError("AUTH_REQUIRED", SIGN_IN_REQUIRED_AR);
    }

    const url = options.url ?? defaultLiveVoiceUrl(options);
    const factory = options.webSocketFactory ?? ((u: string) => new WebSocket(u));

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (code: string, message: string) => {
        if (settled) return;
        settled = true;
        reject(new LiveVoiceAuthError(code, message));
      };

      let ws: WebSocket;
      try {
        ws = factory(url);
      } catch {
        fail("CONNECT_FAILED", "تعذر فتح اتصال الصوت المباشر.");
        return;
      }
      this.ws = ws;
      this.closedByUser = false;

      ws.onopen = () => {
        // Auth first, before any audio/text: the server ignores everything
        // else until the identity is verified (and ignores auth itself when
        // guards are disabled, so this is safe in both modes).
        ws.send(JSON.stringify({ type: "auth", token }));
      };

      ws.onmessage = (event: MessageEvent) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        switch (msg.type) {
          case "ready": {
            this.ready = true;
            const queued = this.outboundQueue.splice(0);
            for (const payload of queued) ws.send(payload);
            this.callbacks.onReady?.({
              model: String(msg.model || ""),
              voice: String(msg.voice || "")
            });
            if (!settled) {
              settled = true;
              resolve();
            }
            break;
          }
          case "audio":
            if (typeof msg.data === "string") {
              this.callbacks.onAudio?.(msg.data, String(msg.mimeType || "audio/pcm;rate=24000"));
            }
            break;
          case "inputTranscript":
            this.callbacks.onInputTranscript?.(String(msg.text || ""));
            break;
          case "outputTranscript":
            this.callbacks.onOutputTranscript?.(String(msg.text || ""));
            break;
          case "interrupted":
            this.callbacks.onInterrupted?.();
            break;
          case "turnComplete":
            this.callbacks.onTurnComplete?.();
            break;
          case "ended":
            this.callbacks.onEnded?.(String(msg.reason || ""));
            break;
          case "error": {
            const code = String(msg.code || "LIVE_ERROR");
            const message = arabicServerError(code, String(msg.message || ""));
            this.callbacks.onError?.(code, message);
            fail(code, message);
            break;
          }
        }
      };

      ws.onerror = () => {
        fail("CONNECT_FAILED", "تعذر الاتصال بجلسة المحادثة الصوتية المباشرة.");
      };

      ws.onclose = () => {
        const wasReady = this.ready;
        this.ready = false;
        this.ws = null;
        this.outboundQueue = [];
        if (!wasReady && !this.closedByUser) {
          fail("CONNECT_FAILED", "أُغلق اتصال الصوت المباشر قبل أن تبدأ الجلسة.");
        }
        this.callbacks.onClose?.();
      };
    });
  }

  private send(payload: Record<string, unknown>): void {
    const text = JSON.stringify(payload);
    if (this.ws && this.ready && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(text);
    } else if (this.ws) {
      // Session not ready yet (auth in flight): queue instead of dropping,
      // the server would ignore pre-auth audio anyway.
      this.outboundQueue.push(text);
    }
  }

  /** Base64 PCM16 mono 16kHz chunk, per the server protocol. */
  sendAudio(base64Pcm16: string): void {
    if (base64Pcm16) this.send({ type: "audio", data: base64Pcm16 });
  }

  sendText(text: string): void {
    if (text.trim()) this.send({ type: "text", text });
  }

  sendContext(text: string): void {
    if (text.trim()) this.send({ type: "context", text });
  }

  end(): void {
    this.closedByUser = true;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: "end" }));
      } catch {}
    }
    try {
      this.ws?.close();
    } catch {}
    this.ws = null;
    this.ready = false;
    this.outboundQueue = [];
  }
}
