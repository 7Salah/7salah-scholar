import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

/**
 * Isolated PostgreSQL integration test for account deletion, FK cascade integrity,
 * multi-institution memberships, orphan memberships, rollback recovery, and
 * idempotent retry safety.
 *
 * Mirrors the exact tables & constraints defined in src/db/schema.ts inside a
 * disposable schema (dropped in `finally`) so it NEVER mutates public/production tables.
 *
 * Safety guards:
 *  - Requires TEST_DATABASE_URL explicitly (never falls back to DATABASE_URL).
 *  - Validates URL syntax and postgres:/postgresql: protocol.
 *  - Refuses non-local hosts or `?host=` overrides unless ALLOW_REMOTE_TEST_DB=true.
 *
 * Usage:
 *   TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/scholar_ci \
 *     node scripts/test-account-deletion-postgres.mjs
 */

const connectionString = process.env.TEST_DATABASE_URL?.trim();
if (!connectionString) {
  console.error(
    "BLOCKED: TEST_DATABASE_URL is not set. Refusing to fall back to DATABASE_URL or run against production."
  );
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(connectionString);
} catch {
  console.error("BLOCKED: TEST_DATABASE_URL is not a valid URL.");
  process.exit(1);
}
if (!["postgres:", "postgresql:"].includes(parsedUrl.protocol)) {
  console.error(`BLOCKED: Unsupported TEST_DATABASE_URL protocol "${parsedUrl.protocol}".`);
  process.exit(1);
}
const queryHost = parsedUrl.searchParams.get("host")?.trim() || "";
const isLocalHost =
  ["127.0.0.1", "localhost", "::1"].includes(parsedUrl.hostname.toLowerCase()) &&
  !queryHost;
if (!isLocalHost && process.env.ALLOW_REMOTE_TEST_DB !== "true") {
  console.error(
    `BLOCKED: Refusing to run destructive test against non-local or overridden host "${queryHost || parsedUrl.hostname}". Set ALLOW_REMOTE_TEST_DB=true only for an isolated staging/test DB.`
  );
  process.exit(1);
}

/**
 * Mirrors the exact transactional deletion logic in src/account-routes.ts DELETE /api/account/me.
 * Accepts an optional `injectFailureAfterMembersDelete` callback to verify full SQL rollback.
 */
async function executeTransactionalAccountDeletion(client, uid, options = {}) {
  await client.query("BEGIN");
  try {
    const removedMembers = await client.query(
      `DELETE FROM institution_members WHERE member_key = $1 RETURNING institution_id`,
      [uid]
    );

    const countsByInstitution = new Map();
    for (const row of removedMembers.rows) {
      countsByInstitution.set(
        row.institution_id,
        (countsByInstitution.get(row.institution_id) || 0) + 1
      );
    }

    for (const [institutionId, decrementBy] of countsByInstitution.entries()) {
      await client.query(
        `UPDATE institutions
           SET member_count = GREATEST(0, member_count - $2),
               updated_at = now()
         WHERE id = $1`,
        [institutionId, decrementBy]
      );
    }

    if (options.injectFailureAfterMembersDelete) {
      await options.injectFailureAfterMembersDelete(client);
    }

    const deletedUser = await client.query(`DELETE FROM users WHERE uid = $1`, [uid]);
    await client.query("COMMIT");
    return {
      removedMemberships: removedMembers.rowCount || 0,
      deletedUsers: deletedUser.rowCount || 0
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

async function countFor(client, sql, params) {
  const res = await client.query(sql, params);
  return res.rows[0].c;
}

const testSchema = `del_audit_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
const client = new Client({ connectionString });
await client.connect();

try {
  await client.query(`CREATE SCHEMA "${testSchema}"`);
  await client.query(`SET search_path TO "${testSchema}"`);

  // Recreate exact relational schema & constraints from src/db/schema.ts
  await client.query(`
    CREATE TABLE users (
      id serial PRIMARY KEY,
      uid text NOT NULL UNIQUE,
      email text NOT NULL,
      display_name text DEFAULT '',
      is_admin boolean NOT NULL DEFAULT false,
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE institutions (
      id serial PRIMARY KEY,
      slug text NOT NULL UNIQUE,
      supabase_id text UNIQUE,
      name_ar text NOT NULL,
      name_fr text NOT NULL,
      institution_type text NOT NULL,
      wilaya_code text NOT NULL,
      wilaya_ar text NOT NULL,
      wilaya_fr text NOT NULL,
      region text NOT NULL,
      member_count integer NOT NULL DEFAULT 0,
      created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now()
    );

    -- Mirrors src/db/schema.ts: member_key has NO FK to users(uid) or users(id)
    CREATE TABLE institution_members (
      id serial PRIMARY KEY,
      institution_id integer NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
      member_key text NOT NULL,
      member_name text NOT NULL DEFAULT 'Scholar',
      member_handle text NOT NULL DEFAULT 'scholar',
      academic_level text DEFAULT '',
      faculty text DEFAULT '',
      role text NOT NULL DEFAULT 'member',
      created_at timestamp DEFAULT now()
    );
    CREATE UNIQUE INDEX institution_members_inst_member_uq
      ON institution_members (institution_id, member_key);

    CREATE TABLE profiles (
      id serial PRIMARY KEY,
      user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name text NOT NULL,
      field text DEFAULT '',
      university text DEFAULT '',
      institution_id integer REFERENCES institutions(id) ON DELETE SET NULL,
      faculty text DEFAULT '',
      academic_level text DEFAULT '',
      academic_title text DEFAULT '',
      bio text DEFAULT '',
      updated_at timestamp DEFAULT now()
    );

    CREATE TABLE rooms (
      id serial PRIMARY KEY,
      room_code text NOT NULL UNIQUE,
      title text NOT NULL,
      field text NOT NULL DEFAULT 'General',
      university text DEFAULT '',
      institution_id integer REFERENCES institutions(id) ON DELETE SET NULL,
      description text DEFAULT '',
      visibility text NOT NULL DEFAULT 'public',
      status text NOT NULL DEFAULT 'open',
      host_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      host_name text NOT NULL,
      focus_duration_min integer DEFAULT 25,
      duration_min integer DEFAULT 60,
      scheduled_at text,
      created_at timestamp DEFAULT now()
    );

    CREATE TABLE student_memory (
      id serial PRIMARY KEY,
      user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      field text DEFAULT '',
      university text DEFAULT '',
      institution_id integer REFERENCES institutions(id) ON DELETE SET NULL,
      faculty text DEFAULT '',
      academic_level text DEFAULT '',
      last_topic text DEFAULT '',
      memory_notes text DEFAULT '',
      updated_at timestamp DEFAULT now()
    );
  `);

  // ---- Test 1: Inspect pg_constraint catalog to confirm FK rules & schema gap ----
  const fkRes = await client.query(
    `SELECT
       cls.relname AS child_table,
       att.attname AS child_col,
       ref.relname AS parent_table,
       con.confdeltype AS on_delete_action
     FROM pg_constraint con
     JOIN pg_class cls ON cls.oid = con.conrelid
     JOIN pg_namespace ns ON ns.oid = cls.relnamespace
     JOIN pg_class ref ON ref.oid = con.confrelid
     JOIN pg_attribute att ON att.attrelid = cls.oid AND att.attnum = ANY(con.conkey)
     WHERE ns.nspname = $1 AND con.contype = 'f'
     ORDER BY cls.relname, att.attname`,
    [testSchema]
  );
  const fkMap = new Map(
    fkRes.rows.map((r) => [`${r.child_table}.${r.child_col}->${r.parent_table}`, r.on_delete_action])
  );
  assert.equal(fkMap.get("profiles.user_id->users"), "c", "profiles.user_id must CASCADE on user delete");
  assert.equal(fkMap.get("rooms.host_user_id->users"), "c", "rooms.host_user_id must CASCADE on user delete");
  assert.equal(fkMap.get("student_memory.user_id->users"), "c", "student_memory.user_id must CASCADE on user delete");
  assert.equal(fkMap.get("institution_members.institution_id->institutions"), "c");
  assert.equal(fkMap.get("profiles.institution_id->institutions"), "n", "profiles.institution_id must SET NULL");
  assert.equal(fkMap.get("rooms.institution_id->institutions"), "n", "rooms.institution_id must SET NULL");
  assert.equal(fkMap.get("student_memory.institution_id->institutions"), "n", "student_memory.institution_id must SET NULL");
  assert.equal(
    fkMap.has("institution_members.member_key->users"),
    false,
    "GAP CONFIRMED: institution_members.member_key has NO FK to users"
  );

  // ---- Seed synthetic fixtures (3 active institutions + 1 disposable + 2 users + 2 orphan keys) ----
  const ownerUid = `test_owner_${randomUUID()}`;
  const otherUid = `test_other_${randomUUID()}`;
  const orphanUid = `test_orphan_${randomUUID()}`;
  const otherOrphanUid = `test_other_orphan_${randomUUID()}`;

  const instARes = await client.query(
    `INSERT INTO institutions (slug, name_ar, name_fr, institution_type, wilaya_code, wilaya_ar, wilaya_fr, region, member_count)
     VALUES ('inst-a', 'جامعة أ', 'Univ A', 'university', '16', 'الجزائر', 'Alger', 'center', 3)
     RETURNING id`
  );
  const instBRes = await client.query(
    `INSERT INTO institutions (slug, name_ar, name_fr, institution_type, wilaya_code, wilaya_ar, wilaya_fr, region, member_count)
     VALUES ('inst-b', 'جامعة ب', 'Univ B', 'university', '31', 'وهران', 'Oran', 'west', 3)
     RETURNING id`
  );
  // Simulate drift where member_count is already 0 before owner leaves (must clamp at 0, never negative)
  const instCRes = await client.query(
    `INSERT INTO institutions (slug, name_ar, name_fr, institution_type, wilaya_code, wilaya_ar, wilaya_fr, region, member_count)
     VALUES ('inst-c', 'جامعة ج', 'Univ C', 'university', '25', 'قسنطينة', 'Constantine', 'east', 0)
     RETURNING id`
  );
  const instDispRes = await client.query(
    `INSERT INTO institutions (slug, name_ar, name_fr, institution_type, wilaya_code, wilaya_ar, wilaya_fr, region, member_count)
     VALUES ('inst-disp', 'مؤسسة مؤقتة', 'Univ Disp', 'university', '09', 'البليدة', 'Blida', 'center', 1)
     RETURNING id`
  );

  const instAId = instARes.rows[0].id;
  const instBId = instBRes.rows[0].id;
  const instCId = instCRes.rows[0].id;
  const instDispId = instDispRes.rows[0].id;

  const ownerRes = await client.query(
    `INSERT INTO users (uid, email, display_name) VALUES ($1, $2, 'Owner') RETURNING id`,
    [ownerUid, `${ownerUid}@example.test`]
  );
  const otherRes = await client.query(
    `INSERT INTO users (uid, email, display_name) VALUES ($1, $2, 'Other') RETURNING id`,
    [otherUid, `${otherUid}@example.test`]
  );
  const ownerId = ownerRes.rows[0].id;
  const otherId = otherRes.rows[0].id;

  await client.query(
    `INSERT INTO profiles (user_id, name, institution_id)
     VALUES ($1, 'Owner', $3), ($2, 'Other', $4)`,
    [ownerId, otherId, instAId, instDispId]
  );
  await client.query(
    `INSERT INTO student_memory (user_id, last_topic, institution_id)
     VALUES ($1, 'Topic A', $3), ($2, 'Topic B', $4)`,
    [ownerId, otherId, instBId, instDispId]
  );
  await client.query(
    `INSERT INTO rooms (room_code, title, host_user_id, host_name, institution_id)
     VALUES
       ('RM_OWNER_1', 'Owner Room 1', $1, 'Owner', $3),
       ('RM_OWNER_2', 'Owner Room 2', $1, 'Owner', $4),
       ('RM_OTHER_1', 'Other Room 1', $2, 'Other', $5)`,
    [ownerId, otherId, instAId, instBId, instDispId]
  );

  // Memberships: owner in 3 institutions (A, B, C), other in A, orphan in A & B, otherOrphan in B
  await client.query(
    `INSERT INTO institution_members (institution_id, member_key, member_name)
     VALUES
       ($1, $5, 'Owner'),
       ($2, $5, 'Owner'),
       ($3, $5, 'Owner'),
       ($1, $6, 'Other'),
       ($1, $7, 'Orphan'),
       ($2, $7, 'Orphan'),
       ($2, $8, 'Other Orphan'),
       ($4, $6, 'Other Disp')`,
    [instAId, instBId, instCId, instDispId, ownerUid, otherUid, orphanUid, otherOrphanUid]
  );

  // ---- Test 2: Unique index constraint blocks duplicate (institution_id, member_key) ----
  let dupRejected = false;
  try {
    await client.query(
      `INSERT INTO institution_members (institution_id, member_key, member_name)
       VALUES ($1, $2, 'Owner Dup')`,
      [instAId, ownerUid]
    );
  } catch (err) {
    assert.equal(err?.code, "23505", "Unique index must reject duplicate membership (23505)");
    dupRejected = true;
  }
  assert.equal(dupRejected, true);

  // ---- Test 3: Bare DELETE FROM users cascades profiles, rooms (2), student_memory
  //              AND proves institution_members (3 rows) are orphaned without explicit cleanup ----
  await client.query("BEGIN");
  await client.query(`DELETE FROM users WHERE uid = $1`, [ownerUid]);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM users WHERE uid = $1`, [ownerUid]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM profiles WHERE user_id = $1`, [ownerId]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM rooms WHERE host_user_id = $1`, [ownerId]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM student_memory WHERE user_id = $1`, [ownerId]), 0);
  assert.equal(
    await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [ownerUid]),
    3,
    "GAP CONFIRMED: bare DELETE FROM users leaves all 3 institution_members rows orphaned"
  );
  await client.query("ROLLBACK");

  // ---- Test 4: Induced failure AFTER institution_members delete + member_count update MUST rollback everything ----
  let rollbackTriggered = false;
  try {
    await executeTransactionalAccountDeletion(client, ownerUid, {
      injectFailureAfterMembersDelete: async () => {
        throw new Error("SIMULATED_TX_FAILURE_BEFORE_USER_DELETE");
      }
    });
  } catch (err) {
    assert.match(String(err?.message || ""), /SIMULATED_TX_FAILURE_BEFORE_USER_DELETE/);
    rollbackTriggered = true;
  }
  assert.equal(rollbackTriggered, true, "Simulated mid-transaction failure must throw");

  // Confirm full rollback: owner user, profile, 2 rooms, memory, 3 memberships, and exact member_counts restored
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM users WHERE uid = $1`, [ownerUid]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM profiles WHERE user_id = $1`, [ownerId]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM rooms WHERE host_user_id = $1`, [ownerId]), 2);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM student_memory WHERE user_id = $1`, [ownerId]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [ownerUid]), 3);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instAId])).rows[0].member_count, 3);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instBId])).rows[0].member_count, 3);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instCId])).rows[0].member_count, 0);

  // ---- Test 5: Retry transactional deletion for owner across multiple institutions (A, B, C) ----
  const ownerDel = await executeTransactionalAccountDeletion(client, ownerUid);
  assert.equal(ownerDel.removedMemberships, 3);
  assert.equal(ownerDel.deletedUsers, 1);

  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM users WHERE uid = $1`, [ownerUid]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM profiles WHERE user_id = $1`, [ownerId]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM rooms WHERE host_user_id = $1`, [ownerId]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM student_memory WHERE user_id = $1`, [ownerId]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [ownerUid]), 0);

  // Counts: instA 3->2, instB 3->2, instC 0->0 (clamped by GREATEST(0, ...))
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instAId])).rows[0].member_count, 2);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instBId])).rows[0].member_count, 2);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instCId])).rows[0].member_count, 0);

  // ---- Test 6: Idempotent retry on already-deleted owner does NOT double-decrement counts or harm other user ----
  const retryOwner = await executeTransactionalAccountDeletion(client, ownerUid);
  assert.equal(retryOwner.removedMemberships, 0);
  assert.equal(retryOwner.deletedUsers, 0);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instAId])).rows[0].member_count, 2);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instBId])).rows[0].member_count, 2);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instCId])).rows[0].member_count, 0);

  // ---- Test 7: Orphan membership cleanup (orphanUid has NO row in users, only 2 institution_members rows) ----
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM users WHERE uid = $1`, [orphanUid]), 0);
  const orphanDel = await executeTransactionalAccountDeletion(client, orphanUid);
  assert.equal(orphanDel.removedMemberships, 2);
  assert.equal(orphanDel.deletedUsers, 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [orphanUid]), 0);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instAId])).rows[0].member_count, 1);
  assert.equal((await client.query(`SELECT member_count FROM institutions WHERE id = $1`, [instBId])).rows[0].member_count, 1);

  // Other user & unrelated orphan remain completely intact
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM users WHERE uid = $1`, [otherUid]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM profiles WHERE user_id = $1`, [otherId]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM rooms WHERE host_user_id = $1`, [otherId]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM student_memory WHERE user_id = $1`, [otherId]), 1);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [otherUid]), 2);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [otherOrphanUid]), 1);

  // ---- Test 8: Institution deletion preserves user profile/room/memory via ON DELETE SET NULL
  //              and cascades only that institution's memberships ----
  await client.query(`DELETE FROM institutions WHERE id = $1`, [instDispId]);
  assert.equal((await client.query(`SELECT institution_id FROM profiles WHERE user_id = $1`, [otherId])).rows[0].institution_id, null);
  assert.equal((await client.query(`SELECT institution_id FROM rooms WHERE host_user_id = $1`, [otherId])).rows[0].institution_id, null);
  assert.equal((await client.query(`SELECT institution_id FROM student_memory WHERE user_id = $1`, [otherId])).rows[0].institution_id, null);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1 AND institution_id = $2`, [otherUid, instDispId]), 0);
  assert.equal(await countFor(client, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1 AND institution_id = $2`, [otherUid, instAId]), 1);

  console.log(
    JSON.stringify(
      {
        status: "PASSED",
        schema: testSchema,
        fkCatalogVerified: true,
        duplicateMembershipRejected23505: true,
        cascadeDeleted: ["profiles", "rooms(2)", "student_memory"],
        institutionMembersGapConfirmed: true,
        multiInstitutionDeletionPassed: true,
        memberCountFloorClampVerified: true,
        rollbackAfterMidTxFailurePassed: true,
        retryAfterRollbackPassed: true,
        idempotentRetryNoDoubleDecrementPassed: true,
        orphanMembershipsCleanupPassed: true,
        institutionOnDeleteSetNullPassed: true,
        crossUserAndOtherOrphanIsolationPassed: true
      },
      null,
      2
    )
  );
} finally {
  try {
    await client.query(`DROP SCHEMA IF EXISTS "${testSchema}" CASCADE`);
  } finally {
    await client.end();
  }
}
