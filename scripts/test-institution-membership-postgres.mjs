import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

/**
 * Isolated PostgreSQL integration test for institution membership transactions:
 * - Row-level FOR UPDATE lock prevents lost-update member_count races under READ COMMITTED
 * - User creation/upsert occurs inside the same transaction
 * - Membership upsert and member_count update are atomic
 * - profiles & student_memory stay consistent when setAsPrimary=true (and untouched when false)
 * - Concurrent duplicate joins by the same user create zero duplicate rows
 * - Concurrent distinct joins & mixed join/leave preserve exact member_count === COUNT(*)
 * - Injected failures after membership insert, user upsert, or profile upsert roll back ALL writes
 *
 * Safety guards:
 *  - Requires TEST_DATABASE_URL explicitly (never falls back to DATABASE_URL).
 *  - Validates URL syntax and postgres:/postgresql: protocol.
 *  - Refuses non-local hosts or `?host=` overrides unless ALLOW_REMOTE_TEST_DB=true.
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

async function createClientInSchema(schemaName) {
  const c = new Client({ connectionString });
  await c.connect();
  await c.query(`SET search_path TO "${schemaName}"`);
  return c;
}

/**
 * Mirrors src/institutions-api.ts joinInstitution transaction logic including SELECT ... FOR UPDATE.
 */
async function runJoinTx(client, params, options = {}) {
  await client.query("BEGIN");
  try {
    await client.query(`SELECT id FROM institutions WHERE id = $1 FOR UPDATE`, [params.institutionId]);

    await client.query(
      `INSERT INTO institution_members
         (institution_id, member_key, member_name, member_handle, academic_level, faculty, role)
       VALUES ($1, $2, $3, $4, $5, $6, 'member')
       ON CONFLICT (institution_id, member_key)
       DO UPDATE SET
         member_name = EXCLUDED.member_name,
         member_handle = EXCLUDED.member_handle,
         academic_level = CASE WHEN EXCLUDED.academic_level <> '' THEN EXCLUDED.academic_level ELSE institution_members.academic_level END,
         faculty = CASE WHEN EXCLUDED.faculty <> '' THEN EXCLUDED.faculty ELSE institution_members.faculty END`,
      [
        params.institutionId,
        params.uid,
        params.memberName,
        params.memberHandle,
        params.academicLevel || "",
        params.faculty || ""
      ]
    );

    if (options.failStage === "after_member_insert") {
      throw new Error("INJECTED_FAILURE_AFTER_MEMBER_INSERT");
    }

    const totalRes = await client.query(
      `SELECT count(*)::int AS total FROM institution_members WHERE institution_id = $1`,
      [params.institutionId]
    );
    const total = totalRes.rows[0].total;

    await client.query(
      `UPDATE institutions SET member_count = $2, updated_at = now() WHERE id = $1`,
      [params.institutionId, total]
    );

    if (params.setAsPrimary !== false) {
      const userRes = await client.query(
        `INSERT INTO users (uid, email, display_name)
         VALUES ($1, $2, $3)
         ON CONFLICT (uid)
         DO UPDATE SET
           email = EXCLUDED.email,
           display_name = CASE WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name ELSE users.display_name END
         RETURNING id`,
        [params.uid, params.email || "", params.memberName]
      );
      const userId = userRes.rows[0].id;

      if (options.failStage === "after_user_upsert") {
        throw new Error("INJECTED_FAILURE_AFTER_USER_UPSERT");
      }

      await client.query(
        `INSERT INTO profiles (user_id, name, university, institution_id, faculty, academic_level, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, now())
         ON CONFLICT (user_id)
         DO UPDATE SET
           university = EXCLUDED.university,
           institution_id = EXCLUDED.institution_id,
           faculty = CASE WHEN EXCLUDED.faculty <> '' THEN EXCLUDED.faculty ELSE profiles.faculty END,
           academic_level = CASE WHEN EXCLUDED.academic_level <> '' THEN EXCLUDED.academic_level ELSE profiles.academic_level END,
           updated_at = now()`,
        [userId, params.memberName, params.institutionNameAr, params.institutionId, params.faculty || "", params.academicLevel || ""]
      );

      if (options.failStage === "after_profile_upsert") {
        throw new Error("INJECTED_FAILURE_AFTER_PROFILE_UPSERT");
      }

      await client.query(
        `INSERT INTO student_memory (user_id, university, institution_id, faculty, academic_level, updated_at)
         VALUES ($1, $2, $3, $4, $5, now())
         ON CONFLICT (user_id)
         DO UPDATE SET
           university = EXCLUDED.university,
           institution_id = EXCLUDED.institution_id,
           faculty = CASE WHEN EXCLUDED.faculty <> '' THEN EXCLUDED.faculty ELSE student_memory.faculty END,
           academic_level = CASE WHEN EXCLUDED.academic_level <> '' THEN EXCLUDED.academic_level ELSE student_memory.academic_level END,
           updated_at = now()`,
        [userId, params.institutionNameAr, params.institutionId, params.faculty || "", params.academicLevel || ""]
      );
    }

    await client.query("COMMIT");
    return { memberCount: total };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

/**
 * Mirrors src/institutions-api.ts leaveInstitution transaction logic including SELECT ... FOR UPDATE.
 */
async function runLeaveTx(client, institutionId, uid) {
  await client.query("BEGIN");
  try {
    await client.query(`SELECT id FROM institutions WHERE id = $1 FOR UPDATE`, [institutionId]);
    await client.query(
      `DELETE FROM institution_members WHERE institution_id = $1 AND member_key = $2`,
      [institutionId, uid]
    );
    const totalRes = await client.query(
      `SELECT count(*)::int AS total FROM institution_members WHERE institution_id = $1`,
      [institutionId]
    );
    const total = totalRes.rows[0].total;
    await client.query(
      `UPDATE institutions SET member_count = $2, updated_at = now() WHERE id = $1`,
      [institutionId, total]
    );
    await client.query("COMMIT");
    return { memberCount: total };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

async function countOf(client, sql, params = []) {
  const res = await client.query(sql, params);
  return res.rows[0].c;
}

const testSchema = `inst_mem_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
const admin = new Client({ connectionString });
await admin.connect();

try {
  await admin.query(`CREATE SCHEMA "${testSchema}"`);
  await admin.query(`SET search_path TO "${testSchema}"`);

  // Mirror exact schema constraints from src/db/schema.ts
  await admin.query(`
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
      name_ar text NOT NULL,
      member_count integer NOT NULL DEFAULT 0,
      updated_at timestamp DEFAULT now()
    );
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
      university text DEFAULT '',
      institution_id integer REFERENCES institutions(id) ON DELETE SET NULL,
      faculty text DEFAULT '',
      academic_level text DEFAULT '',
      updated_at timestamp DEFAULT now()
    );
    CREATE TABLE student_memory (
      id serial PRIMARY KEY,
      user_id integer NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      university text DEFAULT '',
      institution_id integer REFERENCES institutions(id) ON DELETE SET NULL,
      faculty text DEFAULT '',
      academic_level text DEFAULT '',
      updated_at timestamp DEFAULT now()
    );
  `);

  const instRes = await admin.query(
    `INSERT INTO institutions (slug, name_ar, member_count)
     VALUES ('usthb', 'جامعة هواري بومدين', 0), ('univ-oran1', 'جامعة وهران 1', 0)
     RETURNING id, slug, name_ar`
  );
  const usthb = instRes.rows[0];
  const oran1 = instRes.rows[1];

  // Test 1: Atomic join creates user, membership, profile, student_memory, and updates member_count
  await runJoinTx(admin, {
    institutionId: usthb.id,
    institutionNameAr: usthb.name_ar,
    uid: "uid_alice",
    email: "alice@usthb.dz",
    memberName: "Alice",
    memberHandle: "alice",
    faculty: "Informatique",
    academicLevel: "m1",
    setAsPrimary: true
  });
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM users WHERE uid = 'uid_alice'`), 1);
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM institution_members WHERE institution_id = $1`, [usthb.id]), 1);
  assert.equal(await countOf(admin, `SELECT member_count AS c FROM institutions WHERE id = $1`, [usthb.id]), 1);
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM profiles WHERE institution_id = $1`, [usthb.id]), 1);
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM student_memory WHERE institution_id = $1`, [usthb.id]), 1);

  // Test 2: Secondary join (setAsPrimary=false) does NOT overwrite primary profile or student_memory
  await runJoinTx(admin, {
    institutionId: oran1.id,
    institutionNameAr: oran1.name_ar,
    uid: "uid_alice",
    email: "alice@usthb.dz",
    memberName: "Alice",
    memberHandle: "alice",
    setAsPrimary: false
  });
  assert.equal(await countOf(admin, `SELECT member_count AS c FROM institutions WHERE id = $1`, [oran1.id]), 1);
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM profiles WHERE institution_id = $1`, [usthb.id]), 1);
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM student_memory WHERE institution_id = $1`, [usthb.id]), 1);

  // Test 3: Rollback on failures at every stage leaves zero partial writes
  for (const stage of ["after_member_insert", "after_user_upsert", "after_profile_upsert"]) {
    await assert.rejects(
      runJoinTx(
        admin,
        {
          institutionId: usthb.id,
          institutionNameAr: usthb.name_ar,
          uid: `uid_rollback_${stage}`,
          email: "rb@usthb.dz",
          memberName: "Rollback User",
          memberHandle: "rollback",
          setAsPrimary: true
        },
        { failStage: stage }
      )
    );
    assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM users WHERE uid = $1`, [`uid_rollback_${stage}`]), 0, `User leaked on ${stage}`);
    assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM institution_members WHERE member_key = $1`, [`uid_rollback_${stage}`]), 0, `Membership leaked on ${stage}`);
    assert.equal(await countOf(admin, `SELECT member_count AS c FROM institutions WHERE id = $1`, [usthb.id]), 1, `member_count drifted on ${stage}`);
    assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM profiles`), 1, `Profile leaked on ${stage}`);
    assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM student_memory`), 1, `student_memory leaked on ${stage}`);
  }

  // Test 4: Concurrent duplicate joins by the same user produce zero duplicates & exact count
  const dupClients = await Promise.all([1, 2, 3, 4].map(() => createClientInSchema(testSchema)));
  try {
    await Promise.all(
      dupClients.map((c, idx) =>
        runJoinTx(c, {
          institutionId: usthb.id,
          institutionNameAr: usthb.name_ar,
          uid: "uid_dup_user",
          email: "dup@usthb.dz",
          memberName: `Dup ${idx}`,
          memberHandle: "dup",
          setAsPrimary: true
        })
      )
    );
  } finally {
    await Promise.all(dupClients.map((c) => c.end()));
  }
  assert.equal(await countOf(admin, `SELECT count(*)::int AS c FROM institution_members WHERE institution_id = $1 AND member_key = 'uid_dup_user'`, [usthb.id]), 1);
  assert.equal(await countOf(admin, `SELECT member_count AS c FROM institutions WHERE id = $1`, [usthb.id]), 2);

  // Test 5: Concurrent distinct joins + mixed join/leave serialize cleanly via FOR UPDATE
  const concClients = await Promise.all([0, 1, 2, 3, 4].map(() => createClientInSchema(testSchema)));
  try {
    await Promise.all(
      concClients.map((c, i) =>
        runJoinTx(c, {
          institutionId: usthb.id,
          institutionNameAr: usthb.name_ar,
          uid: `uid_conc_${i}`,
          email: `c${i}@usthb.dz`,
          memberName: `Conc ${i}`,
          memberHandle: `conc_${i}`,
          setAsPrimary: true
        })
      )
    );
  } finally {
    await Promise.all(concClients.map((c) => c.end()));
  }
  const actualAfterJoins = await countOf(admin, `SELECT count(*)::int AS c FROM institution_members WHERE institution_id = $1`, [usthb.id]);
  const storedAfterJoins = await countOf(admin, `SELECT member_count AS c FROM institutions WHERE id = $1`, [usthb.id]);
  assert.equal(actualAfterJoins, 7);
  assert.equal(storedAfterJoins, actualAfterJoins);

  // Mixed concurrent leave (uid_conc_0, uid_conc_1) and join (uid_conc_5, uid_conc_6)
  const mixedClients = await Promise.all([0, 1, 2, 3].map(() => createClientInSchema(testSchema)));
  try {
    await Promise.all([
      runLeaveTx(mixedClients[0], usthb.id, "uid_conc_0"),
      runLeaveTx(mixedClients[1], usthb.id, "uid_conc_1"),
      runJoinTx(mixedClients[2], {
        institutionId: usthb.id,
        institutionNameAr: usthb.name_ar,
        uid: "uid_conc_5",
        email: "c5@usthb.dz",
        memberName: "Conc 5",
        memberHandle: "conc_5",
        setAsPrimary: true
      }),
      runJoinTx(mixedClients[3], {
        institutionId: usthb.id,
        institutionNameAr: usthb.name_ar,
        uid: "uid_conc_6",
        email: "c6@usthb.dz",
        memberName: "Conc 6",
        memberHandle: "conc_6",
        setAsPrimary: true
      })
    ]);
  } finally {
    await Promise.all(mixedClients.map((c) => c.end()));
  }
  const actualAfterMixed = await countOf(admin, `SELECT count(*)::int AS c FROM institution_members WHERE institution_id = $1`, [usthb.id]);
  const storedAfterMixed = await countOf(admin, `SELECT member_count AS c FROM institutions WHERE id = $1`, [usthb.id]);
  assert.equal(actualAfterMixed, 7);
  assert.equal(storedAfterMixed, actualAfterMixed);

  console.log(
    JSON.stringify(
      {
        status: "PASSED",
        schemaIsolated: true,
        atomicJoinAndUserUpsert: true,
        secondaryJoinPreservesPrimary: true,
        rollbackVerifiedStages: 3,
        concurrentDuplicateJoinCount: 1,
        concurrentDistinctMemberCount: storedAfterJoins,
        concurrentMixedMemberCount: storedAfterMixed
      },
      null,
      2
    )
  );
} finally {
  await admin.query(`DROP SCHEMA IF EXISTS "${testSchema}" CASCADE`).catch(() => {});
  await admin.end();
}
