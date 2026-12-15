# V27 Follow-up Verification — CI and Live RPC Grants
Date: 2026-12-15
Branch: `upgrade/v27-progressive-experience`

## CI result on the reviewed branch commit

GitHub Actions run [49588759942](https://github.com/7Salah/7salah-scholar/actions/runs/49588759942), run number 163, was fetched by exact commit SHA:

`fab1641c1effe6996badf8eb376c788fe21a4a2b`

Conclusion: **success**.

All steps in the single verification job completed successfully:
- dependency installation;
- Supabase build-variable presence/format validation (values were not printed);
- production bundle build without deployment;
- TypeScript static check;
- local API startup and health check;
- project verification tests.

The workflow is configured for pushes to this development branch and has no deployment step. This verifies the exact reviewed commit's build and configured checks, not full application behavior.

## Live Supabase function privilege re-check

A read-only catalog query was run against the active `7salah-scholar` project. No schema, grants, rows, policies, or function definitions were changed.

The following live functions are `SECURITY DEFINER` and currently have EXECUTE grants to `PUBLIC`, `anon`, `authenticated`, `postgres`, and `service_role`:

- `public.create_study_group_chat(text, boolean)`
- `public.join_public_group_chat(uuid)`

The live function bodies both check `auth.uid()` and raise an exception when it is null. Therefore, this catalog finding alone does **not** establish that an anonymous caller can successfully create or join a group. It does establish a least-privilege mismatch: the live grants are broader than the checked-in `supabase-chat-schema.sql`, which explicitly revokes EXECUTE from `PUBLIC` and `anon` and grants it to `authenticated`.

Recommended remediation is to reconcile the live grants with the reviewed schema after confirming every legitimate caller and preserving authenticated behavior. This must be tested in a non-production environment first. No grant changes were applied.

## Release blockers remain

1. Dual study-group creation remains unresolved: the Supabase chat RPC and Express `POST /api/groups` can create separate records and separate IDs for one user action. The client still suppresses the Express write failure in the Supabase success path.
2. Firebase-to-Supabase identity mapping remains design-only; a client-only token substitution is not safe with the current UUID profile and `auth.uid()`-based RLS model.
3. The chat-trigger compatibility SQL remains review-only and has not been applied or tested in staging.
4. Browser-level tests for group membership, private-room invitations, WebSocket authorization, Supabase RLS/Realtime, and account linking remain outstanding.
5. The Express network store's persistence/backup and multi-replica behavior still require deployment-environment verification.

## Safety boundary

No production database changes, migrations, grant changes, merges, or deployments were performed. No paid resources were started. The next implementation step must address the group identity/creation boundary without dropping or guessing mappings for existing groups, rooms, tasks, or message history.
