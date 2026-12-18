import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { randomUUID } from "node:crypto";

const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString, "TEST_DATABASE_URL is required for the isolated PostgreSQL XP test");

const admin = new Client({ connectionString });
await admin.connect();
let service;
let concurrent;

try {
  await admin.query("DO $$ BEGIN " +
    "IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF; " +
    "IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF; " +
    "IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; " +
    "ELSE ALTER ROLE service_role BYPASSRLS; END IF; END $$;");

  const candidate = await readFile(
    new URL("../docs/audit/sql/scholar_xp_ledger_candidate.sql", import.meta.url),
    "utf8"
  );
  await admin.query(candidate);

  service = new Client({ connectionString });
  concurrent = new Client({ connectionString });
  await Promise.all([service.connect(), concurrent.connect()]);
  await Promise.all([
    service.query("set role service_role"),
    concurrent.query("set role service_role")
  ]);

  const uid = (label) => "ci-xp-" + label + "-" + randomUUID();
  const award = async (client, userId, eventType, sourceType, sourceId) => {
    const result = await client.query(
      "select * from public.award_scholar_xp($1, $2, $3, $4)",
      [userId, eventType, sourceType, sourceId]
    );
    return result.rows[0];
  };
  const summary = async (userId) => {
    const result = await service.query(
      "select * from public.get_scholar_xp_summary($1)",
      [userId]
    );
    return result.rows[0];
  };

  const basicUid = uid("basic");
  const first = await award(service, basicUid, "research_saved", "research", "research-001");
  assert.equal(first.awarded, true);
  assert.equal(first.points_awarded, 5);
  assert.equal(first.reason, "awarded");
  const duplicate = await award(service, basicUid, "research_saved", "research", "research-001");
  assert.equal(duplicate.awarded, false);
  assert.equal(duplicate.reason, "duplicate_event");
  assert.equal((await summary(basicUid)).total_xp, "5");
  assert.equal((await summary(basicUid)).daily_xp, 5);

  const activityUid = uid("activity-cap");
  for (let i = 0; i < 6; i++) {
    const result = await award(service, activityUid, "quiz_completed", "quiz", "quiz-" + i);
    assert.equal(result.awarded, true);
  }
  const activityLimited = await award(service, activityUid, "quiz_completed", "quiz", "quiz-over-cap");
  assert.equal(activityLimited.awarded, false);
  assert.equal(activityLimited.reason, "activity_limit_reached");
  assert.equal((await summary(activityUid)).daily_xp, 90);

  const capUid = uid("daily-cap");
  for (let i = 0; i < 100; i++) {
    const result = await award(service, capUid, "review_completed", "review", "review-" + i);
    assert.equal(result.awarded, true);
  }
  for (let i = 0; i < 3; i++) {
    const result = await award(service, capUid, "quiz_completed", "quiz", "cap-quiz-" + i);
    assert.equal(result.awarded, true);
  }
  const toppedUp = await award(service, capUid, "research_saved", "research", "cap-research-1");
  assert.equal(toppedUp.awarded, true);
  assert.equal(toppedUp.daily_xp, 150);
  const capped = await award(service, capUid, "challenge_completed", "challenge", "after-cap");
  assert.equal(capped.awarded, false);
  assert.equal(capped.reason, "daily_cap_reached");
  const rejectedReplay = await award(service, capUid, "challenge_completed", "challenge", "after-cap");
  assert.equal(rejectedReplay.awarded, false);
  assert.equal(rejectedReplay.reason, "duplicate_event");
  const rejectedClaim = await service.query(
    "select status, points, result_reason from public.scholar_xp_events where firebase_uid = $1 and source_id = $2",
    [capUid, "after-cap"]
  );
  assert.deepEqual(rejectedClaim.rows[0], { status: "rejected", points: 0, result_reason: "daily_cap_reached" });
  assert.equal((await summary(capUid)).daily_xp, 150);

  const duplicateRaceUid = uid("duplicate-race");
  const duplicateRace = await Promise.all([
    award(service, duplicateRaceUid, "post_created", "post", "post-race-1"),
    award(concurrent, duplicateRaceUid, "post_created", "post", "post-race-1")
  ]);
  assert.equal(duplicateRace.filter((x) => x.awarded).length, 1);
  assert.equal(duplicateRace.filter((x) => x.reason === "duplicate_event").length, 1);
  assert.equal((await summary(duplicateRaceUid)).total_xp, "10");

  const concurrencyUid = uid("daily-race");
  for (let i = 0; i < 100; i++) {
    await award(service, concurrencyUid, "review_completed", "review", "race-review-" + i);
  }
  for (let i = 0; i < 2; i++) {
    await award(service, concurrencyUid, "quiz_completed", "quiz", "race-quiz-" + i);
  }
  const capRace = await Promise.all([
    award(service, concurrencyUid, "challenge_completed", "challenge", "challenge-race-a"),
    award(concurrent, concurrencyUid, "challenge_completed", "challenge", "challenge-race-b")
  ]);
  assert.equal(capRace.filter((x) => x.awarded).length, 1);
  assert.equal(capRace.filter((x) => x.reason === "daily_cap_reached").length, 1);
  assert.equal((await summary(concurrencyUid)).daily_xp, 150);

  const invalidSource = await award(service, uid("bad-source"), "quiz_completed", "post", "forged");
  assert.equal(invalidSource.reason, "invalid_source_type");
  const invalidEvent = await award(service, uid("bad-event"), "client_supplied_xp", "quiz", "forged");
  assert.equal(invalidEvent.reason, "invalid_event_type");

  await admin.query("set role anon");
  await assert.rejects(
    admin.query("select * from public.award_scholar_xp($1, $2, $3, $4)", [uid("anon"), "quiz_completed", "quiz", "anon-1"]),
    /permission denied/i
  );
  await assert.rejects(
    admin.query("select * from public.scholar_xp_events"),
    /permission denied/i
  );
  await admin.query("reset role");
  await admin.query("set role authenticated");
  await assert.rejects(
    admin.query("select * from public.get_scholar_xp_summary($1)", [uid("authenticated")]),
    /permission denied/i
  );
  await admin.query("reset role");

  console.log("PostgreSQL XP ledger tests passed: trusted event allowlist, idempotency, per-activity cap, 150/day cap, concurrent cap enforcement, summary, and role isolation.");
} finally {
  await Promise.all([service?.end(), concurrent?.end()].filter(Boolean));
  await admin.end();
}
