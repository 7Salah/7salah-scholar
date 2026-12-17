# V27 Live Voice Authentication and Cost-Abuse Review — 2026-12-17

## Scope
Reviewed `live-voice.ts` and the `/ws-live` upgrade path. No provider key, billing account, production environment, live user session, or database was accessed.

## Confirmed high-priority issue fixed on this branch

### Unauthenticated clients could start billable Gemini Live sessions
- Before the fix, every WebSocket connection to `/ws-live` immediately attempted to open a Gemini Live session.
- The route did not verify a Firebase identity, apply an account-level session limit, or cap the WebSocket message payload at the service boundary.
- This allowed unauthenticated connections to potentially consume provider quota/cost and could be abused for resource exhaustion.
- The service now requires an initial `{ type: "auth", token }` message and verifies the Firebase ID token before any Gemini session is created.
- It now allows only one active Live Voice session per UID and limits each UID to four session starts per rolling ten-minute window in this process.
- A 10-second authentication handshake timeout closes unauthenticated sockets.
- The WebSocket transport now enforces a 64 KiB maximum payload; audio input is separately bounded to 48 KiB and text/context remains capped at 6,000 characters.
- Provider credentials are now read only from server-side `GEMINI_API_KEY`; the `VITE_GEMINI_API_KEY` fallback was removed to avoid accidental client-bundle exposure.
- Static regression assertions were added for authentication, payload bounds, per-user limits, and server-only key configuration.
- Fix commit: `3c17a76e1ba0fa3abf7182718b5eef5f88b443f2`.
- Test commit: `8db8d4c98ebbbeadc06c33021c0fc366d354847d`.

## Important compatibility note
- The required client handshake is now `{ type: "auth", token: <Firebase ID token> }` before sending audio, text, or context.
- A repository-wide source search did not find an existing client implementation that connects to `/ws-live`. If a separate client exists outside this repository, it must be updated to send the auth message first.
- The account/session throttles are in-memory and reset on process restart. They are a protective baseline, not a durable distributed quota system. For multi-instance production, use a shared rate-limit store or provider-side quota controls.

## Remaining verification
- CI must pass on the latest code commit.
- Test a signed-in client handshake and confirm an unauthenticated connection cannot create a provider session.
- Verify audio chunks, interruption, reconnect, close, and quota behavior in a browser/staging environment.
- Review provider billing/quota configuration separately; it was not inspected.
- No live provider call, database migration, production write, deployment, or merge to `main` was performed.
