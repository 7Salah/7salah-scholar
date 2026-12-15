# V27 Firebase–Supabase Browser Auth Boundary Review

Date: 2026-12-15
Branch: `upgrade/v27-progressive-experience`
Scope: source inspection only. No runtime, database, identity, or deployment changes.

## Confirmed browser behavior

1. `src/lib/firebase.ts` owns the primary Firebase browser auth state and exposes the current Firebase user plus fresh Firebase ID tokens.
2. `src/lib/supabase.ts` creates a Supabase client with a separately persisted auth session (`7s_supa_auth`), automatic refresh, and URL session detection. It does not currently configure a Firebase-token `accessToken` callback.
3. `src/lib/supabaseChat.ts` reads the independent Supabase session through `client.auth.getSession()` and subscribes to Supabase Auth state changes.
4. The same module still exposes Supabase email/password sign-in, student sign-up, magic-link sign-in, and Supabase sign-out helpers.
5. `src/tabs/ChatTab.tsx` subscribes to the Supabase session and loads the user's profile, conversations, and realtime-related data using the Supabase UUID user ID. Firebase email/display name are used as form prefills/fallback display metadata, not as the database identity.
6. The chat UI therefore currently has two distinct auth contexts: Firebase for the wider 7Salah application and Supabase Auth for the chat data model.

## Confirmed data-model constraint

The existing migration plan and prior read-only live catalog review establish that chat profile, membership, message, and conversation ownership identifiers are UUID-based and tied to `auth.uid()`. In particular, `profiles.id` references `auth.users(id)`. A Firebase UID string cannot safely be substituted for these UUIDs, and adding only an access-token callback would not complete the identity migration.

## Risks if changed prematurely

- Removing the Supabase sign-in UI before account mapping exists can strand existing chat users and their conversation history.
- Replacing the Supabase session with a Firebase token without changing every relevant RLS policy, RPC, default, trigger, and helper risks UUID cast failures or incorrect authorization.
- Creating profile UUIDs from browser-submitted IDs would permit identity-claiming attacks.
- Matching accounts by email alone is not proof that the same person controls both accounts.
- A mapping helper must not become a client-readable or client-writable identity directory.

## Required safe design gates

1. Preserve current Supabase Auth behavior until a migration and rollback plan is fully tested.
2. Resolve Firebase UID to an existing chat profile UUID only through a server-controlled, uniquely constrained mapping.
3. Provision or link mappings only after Firebase Admin verifies the Firebase ID token and the user independently proves control of the existing Supabase identity where one exists.
4. Keep profile UUIDs and existing foreign keys stable unless a separately reviewed schema migration proves otherwise.
5. Replace every UUID-based authorization assumption consistently; do not change only the browser client.
6. Test linked, unlinked, revoked, mismatched, and duplicate identity cases, plus private conversations, group membership, RLS, RPC, Realtime, and attachment Storage policies.
7. Verify behavior using real Firebase-issued tokens against a disposable staging project before any production change. The currently stopped experimental project must not be started merely for this audit.

## Decision

The dual-auth boundary is confirmed in source. The existing design plan is directionally correct; no safe one-line client fix exists. Keep both auth paths intact for now. The identity migration remains blocked pending full schema inventory, trusted mapping/provisioning design, staging tests, and rollback verification.

## Change and validation record

Documentation-only review. No source code, Supabase SQL/data/grants/settings, Firebase custom claims, or deployment targets were changed. CI must be checked against this exact documentation commit; no test success is implied by this report.
