# V27 WebSocket Identity and Payload Security Review — 2026-12-17

## Scope
Follow-up source review of the authenticated WebSocket hello handshake and live room transport in `server.ts`. No live database, credentials, deployment, or production service was accessed or modified.

## Confirmed issues fixed on this branch

### 1. Authenticated WebSocket hello trusted client-supplied profile fields
- After Firebase ID token verification, the server previously copied `name`, `handle`, `field`, `university`, and `level` from the hello message into the peer profile and persistent profile snapshot.
- A user could therefore impersonate another person's display identity or falsify academic metadata in online presence and the stored directory, while still using their own authenticated UID. This was profile-integrity spoofing, not account takeover.
- The server now establishes peer identity and display/academic fields from the verified UID, decoded token, and server-side profile. The client hello fields are ignored for identity/profile initialization.
- Regression assertions now reject reintroduction of client-controlled assignments.
- Fix commit: `d1a3315fa98901ec90b8f096cbf0b550fbed5c84`.
- Test commit: `273eb3a80875d424d1d92168e3fe9207671c9473`.

### 2. WebSocket messages had no explicit maximum payload
- The live room WebSocket server was created without an explicit `maxPayload`.
- It now rejects messages larger than 256 KiB at the WebSocket transport layer. This bounds individual inbound frames while leaving room for ordinary chat metadata and RTC signaling.
- A static regression assertion verifies the configured bound.
- Fix commit: `31c02184e0c290003a8cb3dc970a687504cd18ef`.
- Test commit: `7718a8f1dfa850c0b041c0d11a4c33b009a2f810`.

## Previously fixed in the same review sequence
- Group task progress no longer returns private challenge answer keys, attempt counters, or the full verified-progress UID map.
- Regression assertion added to the security guard script.
- Fix commit: `cc00fb7fb0301e97d9114a56938b320ca5eda4cd`; test commit: `0f2fbadf0814638246101950c0ccc5289af378d6`.

## Remaining concerns
- Room chat, study-sync, timer, and RTC signaling still need stricter per-message schemas and per-user/action rate limits. The transport-level payload cap does not replace those controls.
- The 256 KiB limit should be exercised against real browser-generated SDP/ICE payloads and supported attachment metadata in integration tests.
- Per-process WebSocket room state, online presence, and invite throttles are not shared across multiple server instances.
- Public-group read visibility should be confirmed as an intentional product choice.
- The room-create endpoint accepts display-only host labels and academic descriptors from the client; they should be treated as unverified display metadata, not proof of affiliation. The authenticated UID remains the host identity.
- No browser, staging, multi-instance, or live authorization test was run.

## CI and deployment status
- Earlier CI run `50105410468` on commit `09fe2b051c89fe92919b9f78956f0592ba8cd405` completed successfully. That run predates the latest WebSocket identity and payload changes.
- Later CI attempts were cancelled by the workflow's `cancel-in-progress` concurrency setting when subsequent commits arrived. They do not count as passing checks for the latest code.
- A fresh run for the latest branch head must complete successfully before these changes are considered CI-verified.
- No database migration, production write, deployment, or merge to `main` was performed.
