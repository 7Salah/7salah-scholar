import assert from "node:assert/strict";
import { Client } from "pg";
import { randomUUID } from "node:crypto";

const connectionString = process.env.TEST_DATABASE_URL;
assert.ok(connectionString, "TEST_DATABASE_URL is required");
const parsed = new URL(connectionString);
assert.ok(["127.0.0.1", "localhost", "::1"].includes(parsed.hostname), "Refusing non-local PostgreSQL host");
assert.equal(parsed.pathname, "/scholar_ci", "Refusing database other than isolated scholar_ci");
process.env.DATABASE_URL = connectionString;
process.env.SQL_SSL = "false";

const setup = new Client({ connectionString });
await setup.connect();
try {
  await setup.query(`
    create table if not exists public.users (
      id serial primary key,
      uid text not null unique
    );
    create table if not exists public.institution_members (
      id serial primary key,
      institution_id integer not null,
      member_key text not null,
      member_name text not null default 'Scholar',
      member_handle text not null default 'scholar',
      academic_level text,
      faculty text,
      role text not null default 'member',
      created_at timestamp default now()
    );
  `);
} finally {
  await setup.end();
}

const { deleteSqlAccountData } = await import("../src/account-routes.ts");
const verify = new Client({ connectionString });
await verify.connect();
const uid = (label) => `ci-account-delete-${label}-${randomUUID()}`;

try {
  const targetUid = uid("target");
  const otherUid = uid("other");
  await verify.query("insert into public.users (uid) values ($1), ($2)", [targetUid, otherUid]);
  await verify.query(
    "insert into public.institution_members (institution_id, member_key) values (1, $1), (2, $1), (1, $2)",
    [targetUid, otherUid]
  );

  await deleteSqlAccountData(targetUid);
  const targetUser = await verify.query("select uid from public.users where uid = $1", [targetUid]);
  const targetMemberships = await verify.query("select member_key from public.institution_members where member_key = $1", [targetUid]);
  const otherUser = await verify.query("select uid from public.users where uid = $1", [otherUid]);
  const otherMemberships = await verify.query("select member_key from public.institution_members where member_key = $1", [otherUid]);

  assert.equal(targetUser.rowCount, 0, "target SQL identity must be deleted");
  assert.equal(targetMemberships.rowCount, 0, "all target institution memberships must be deleted");
  assert.equal(otherUser.rowCount, 1, "unrelated SQL identity must remain");
  assert.equal(otherMemberships.rowCount, 1, "unrelated institution membership must remain");

  const orphanUid = uid("orphan");
  await verify.query("insert into public.institution_members (institution_id, member_key) values (3, $1)", [orphanUid]);
  await deleteSqlAccountData(orphanUid);
  const orphanMemberships = await verify.query("select 1 from public.institution_members where member_key = $1", [orphanUid]);
  assert.equal(orphanMemberships.rowCount, 0, "orphan membership must be cleaned");

  console.log("PostgreSQL account deletion tests passed: identity removal, multi-institution membership cleanup, cross-user isolation, and orphan membership cleanup.");
} finally {
  await verify.end();
}
