# Firestore Security Specification — 7Salah

## Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`briefs`, `feedback`, `linkReports`) belongs strictly to `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. Subcollection writes (`briefs`, `feedback`, `linkReports`) verify the parent `/users/{userId}` document exists and matches `uid == request.auth.uid` (Master Gate).
3. `/waitlist/{userId}` strictly allows one document per authenticated user (`userId == request.auth.uid`), with updates restricted solely to `priceChoice` and `updatedAt`.
4. No collection permits unauthenticated writes, blanket reads, or cross-user `list` queries on PII (`users` and `waitlist` deny `list` completely).
5. All `createdAt` and `updatedAt` timestamps must equal `request.time`; `createdAt`, `uid`, `userId`, and `id` are immutable after creation.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: `GET /users/u1` or `CREATE /waitlist/u1` with `auth == null`.
2. **Unverified email spoofing**: `CREATE /users/u1` with `auth.uid == 'u1'` and `auth.token.email_verified == false`.
3. **Cross-user get**: `GET /users/u2` or `GET /users/u2/briefs/b1` as `u1`.
4. **Cross-user impersonation on create**: `CREATE /users/u1/briefs/b1` with `userId: 'u2'` in payload.
5. **Shadow / privilege escalation field**: `CREATE /users/u1` with extra ghost field `isAdmin: true` or `isPro: true`.
6. **Blanket list query scraping**: `LIST /users` or `LIST /waitlist` as signed-in `u1`.
7. **ID poisoning (>128 chars or invalid chars)**: `CREATE /users/u1/briefs/${'a'.repeat(130)}` or `briefId = '../bad'`.
8. **Client-spoofed timestamp**: `CREATE /waitlist/u1` with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
9. **Immutable field mutation**: `UPDATE /waitlist/u1` changing `email` or `createdAt` instead of only `priceChoice` + `updatedAt`.
10. **Invalid enum value poisoning**: `UPDATE /waitlist/u1` setting `priceChoice: 'unlimited_free'`.
11. **Oversized payload DoS**: `CREATE /users/u1/feedback/f1` with 2,000-character `comment` exceeding `maxLength: 280`.
12. **Orphaned subcollection write**: `CREATE /users/u1/briefs/b1` when parent `/users/u1` does not exist.
