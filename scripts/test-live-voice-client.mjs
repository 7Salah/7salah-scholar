// Protocol test for src/lib/liveVoiceClient.ts against the real live-voice.ts
// server, locally, with no production or Gemini connection:
//  1. Signed out: Arabic error, no socket opened.
//  2. Fake socket: auth is the first message; audio queues until "ready".
//  3. Guards ON + fake token: real server rejects INVALID_AUTH.
//  4. Guards OFF: auth message does not break the old flow (server proceeds
//     to session creation and fails only on the missing Gemini key).
// Run: node --import tsx scripts/test-live-voice-client.mjs
import http from "node:http";
import assert from "node:assert";
import WebSocket from "ws";
import { LiveVoiceClient, LiveVoiceAuthError } from "../src/lib/liveVoiceClient.ts";

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

// 1. Signed out -> Arabic error, factory never called.
{
  let factoryCalled = false;
  const client = new LiveVoiceClient();
  await assert.rejects(
    client.connect({
      url: "ws://127.0.0.1:1/ws-live",
      tokenProvider: async () => null,
      webSocketFactory: () => {
        factoryCalled = true;
        throw new Error("must not open");
      }
    }),
    (err) => err instanceof LiveVoiceAuthError && err.code === "AUTH_REQUIRED" && /سجّل دخولك/.test(err.message)
  );
  assert.equal(factoryCalled, false);
  ok("signed out: Arabic AUTH_REQUIRED, no socket opened");
}

// 2. Fake socket: auth first, queue until ready, flush in order.
{
  const sent = [];
  let fake;
  const client = new LiveVoiceClient();
  const connecting = client.connect({
    url: "ws://example.invalid/ws-live",
    tokenProvider: async () => "fake-token",
    webSocketFactory: () => {
      fake = {
        readyState: WebSocket.OPEN,
        send: (text) => sent.push(JSON.parse(text)),
        close: () => fake.onclose?.()
      };
      queueMicrotask(() => fake.onopen?.());
      return fake;
    }
  });
  // Let onopen fire, then queue audio before ready.
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(sent, [{ type: "auth", token: "fake-token" }]);
  client.sendAudio("QUJD");
  client.sendText("مرحبا");
  assert.equal(sent.length, 1, "audio/text must wait for ready");
  fake.onmessage({ data: JSON.stringify({ type: "ready", model: "m", voice: "Zephyr" }) });
  await connecting;
  assert.deepEqual(sent.slice(1), [
    { type: "audio", data: "QUJD" },
    { type: "text", text: "مرحبا" }
  ]);
  client.end();
  assert.equal(sent.at(-1).type, "end");
  ok("auth is first message; outbound queues until ready, flushes in order");
}

// Real server harness.
async function withLiveServer(env, fn) {
  const prev = { ...process.env };
  Object.assign(process.env, env);
  delete process.env.GEMINI_API_KEY;
  const { createLiveVoiceWss } = await import(`../live-voice.ts?case=${Date.now()}-${Math.random()}`);
  const wss = createLiveVoiceWss();
  const server = http.createServer();
  server.on("upgrade", (req, socket, head) => {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `ws://127.0.0.1:${server.address().port}/ws-live?lang=ar`;
  try {
    await fn(url);
  } finally {
    wss.close();
    server.close();
    process.env = prev;
  }
}

// 3. Guards ON + fake token -> server INVALID_AUTH, Arabic client message.
await withLiveServer({ AI_QUOTA_GUARDS_ENABLED: "true" }, async (url) => {
  const client = new LiveVoiceClient();
  await assert.rejects(
    client.connect({
      url,
      tokenProvider: async () => "not-a-real-token",
      webSocketFactory: (u) => new WebSocket(u)
    }),
    (err) => err instanceof LiveVoiceAuthError && err.code === "INVALID_AUTH" && /سجّل دخولك من جديد/.test(err.message)
  );
  ok("guards on: fake token rejected INVALID_AUTH by real server");
});

// 4. Guards OFF: extra auth message must not break the previous flow; the
// server goes straight to session creation (fails only on missing API key).
await withLiveServer({ AI_QUOTA_GUARDS_ENABLED: "" }, async (url) => {
  const client = new LiveVoiceClient();
  await assert.rejects(
    client.connect({
      url,
      tokenProvider: async () => "fake-token",
      webSocketFactory: (u) => new WebSocket(u)
    }),
    (err) => err instanceof LiveVoiceAuthError && err.code === "MISSING_API_KEY"
  );
  ok("guards off: auth message ignored, previous flow intact");
});

console.log(`\n${passed}/4 live-voice client protocol tests passed`);
process.exit(0);
