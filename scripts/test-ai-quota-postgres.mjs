import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { randomUUID } from "node:crypto";

const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString, "TEST_DATABASE_URL is required for the isolated PostgreSQL test");

const admin = new Client({ connectionString });
await admin.connect();

try {
  await admin.query(`
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
    end
    $$;
  `);

  const migration = await readFile(
    new URL("../supabase/migrations/20261217000100_ai_authenticated_trial_and_quota.sql", import.meta.url),
    "utf8"
  );
  await admin.query(migration);

  const service = new Client({ connectionString });
  const concurrent = new Client({ connectionString });
  await Promise.all([service.connect(), concurrent.connect()]);
  await Promise.all([service.query("set role service_role"), concurrent.query("set role service_role")]);

  const reserve = async (client, uid, requestId, feature = "integration_test") => {
    const result = await client.query(
      "select * from public.reserve_ai_request($1, $2::uuid, $3)",
      [uid, requestId, feature]
    );
    return result.rows[0];
  };
  const settle = async (client, uid, requestId, success) => {
    const result = await client.query(
      "select public.settle_ai_request($1, $2::uuid, $3) as settled",
      [uid, requestId, success]
    );
    return result.rows[0].settled;
  };
  const uid = (label) => `ci-${label}-${randomUUID()}`;
  const id = () => randomUUID();

  // One free trial per Firebase UID, followed by five daily units.
  const quotaUid = uid("quota");
  const trialId = id();
  const trial = await reserve(service, quotaUid, trialId);
  assert.equal(trial.allowed, true);
  assert.equal(trial.allocation, "trial");
  assert.equal((await reserve(service, quotaUid, trialId)).reason, "duplicate_request");
  assert.equal(await settle(service, quotaUid, trialId, true), true);
  const daily = [];
  for (let i = 0; i < 5; i++) {
    const item = await reserve(service, quotaUid, id());
    assert.equal(item.allowed, true, `daily unit ${i + 1} should be allowed`);
    assert.equal(item.allocation, "daily");
    daily.push(item);
  }
  const exhausted = await reserve(service, quotaUid, id());
  assert.equal(exhausted.allowed, false);
  assert.equal(exhausted.reason, "daily_limit_reached");

  // A failed daily request refunds its unit and permits the same key to retry.
  const refundUid = uid("daily-refund");
  const refundTrialId = id();
  const trial2 = await reserve(service, refundUid, refundTrialId);
  assert.equal(trial2.allocation, "trial");
  await settle(service, refundUid, refundTrialId, true);
  const dailyRetryId = id();
  assert.equal((await reserve(service, refundUid, dailyRetryId)).allowed, true);
  assert.equal(await settle(service, refundUid, dailyRetryId, false), true);
  const dailyRetry = await reserve(service, refundUid, dailyRetryId);
  assert.equal(dailyRetry.allowed, true);
  assert.equal(dailyRetry.allocation, "daily");
  await settle(service, refundUid, dailyRetryId, true);

  // Concurrent first requests must serialize: exactly one trial, one daily.
  const raceUid = uid("first-race");
  const raceIds = [id(), id()];
  const raceResults = await Promise.all([
    reserve(service, raceUid, raceIds[0]),
    reserve(concurrent, raceUid, raceIds[1])
  ]);
  assert.equal(raceResults.filter((x) => x.allowed && x.allocation === "trial").length, 1);
  assert.equal(raceResults.filter((x) => x.allowed && x.allocation === "daily").length, 1);

  // Releasing the trial while the same idempotency key is retried must not deadlock.
  const deadlockUid = uid("trial-lock-order");
  const deadlockId = id();
  assert.equal((await reserve(service, deadlockUid, deadlockId)).allocation, "trial");
  const raceSettlement = settle(service, deadlockUid, deadlockId, false);
  const raceRetry = reserve(concurrent, deadlockUid, deadlockId);
  let timeout;
  try {
    await Promise.race([
      Promise.all([raceSettlement, raceRetry]),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error("trial release/retry lock-order test timed out")), 8000);
      })
    ]);
  } finally {
    clearTimeout(timeout);
  }
  await settle(service, deadlockUid, deadlockId, false);
  const afterRelease = await reserve(service, deadlockUid, deadlockId);
  assert.equal(afterRelease.allowed, true);
  assert.equal(afterRelease.allocation, "trial");
  await settle(service, deadlockUid, deadlockId, true);

  // A reservation left behind by a process crash remains durable and can be
  // reconciled by a fresh server process using the same service-role RPC.
  const restartUid = uid("process-restart");
  const restartRequestId = id();
  const beforeRestart = await reserve(service, restartUid, restartRequestId);
  assert.equal(beforeRestart.allowed, true);
  assert.equal(beforeRestart.allocation, "trial");
  // Use a fresh database client to model recovery after the original process is gone.
  const restartedService = new Client({ connectionString });
  await restartedService.connect();
  await restartedService.query("set role service_role");
  assert.equal(await settle(restartedService, restartUid, restartRequestId, true), true);
  assert.equal((await reserve(restartedService, restartUid, restartRequestId)).reason, "duplicate_request");
  await restartedService.end();

  // Empty feature strings are invalid.
  const invalid = await reserve(service, uid("invalid"), id(), "   ");
  assert.equal(invalid.allowed, false);
  assert.equal(invalid.reason, "invalid_request");

  // Public roles must not execute the privileged RPC.
  await service.query("reset role");
  await service.query("set role anon");
  await assert.rejects(
    service.query("select * from public.reserve_ai_request($1, $2::uuid, $3)", [uid("anon"), id(), "test"]),
    /permission denied/i
  );
  await service.query("reset role");

  console.log("PostgreSQL AI quota integration tests passed: trial, 5/day, idempotency, refunds, concurrency, lock ordering, validation, and service-only execution.");
  await Promise.all([service.end(), concurrent.end()]);
} finally {
  await admin.end();
}
