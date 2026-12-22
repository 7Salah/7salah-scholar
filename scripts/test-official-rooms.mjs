/**
 * Static guards for official rooms + hybrid moderation.
 *
 * Verifies, without a database, that supabase-chat-schema.sql (section 11)
 * and src/lib/supabaseChat.ts keep the agreed safety shape:
 *  - official-room classification, partial unique index, idempotent seed
 *    (Oran 2 / Social Sciences / year 1 / intro-sociology only)
 *  - confirmed-email join, guests cannot join, banned/muted cannot post
 *  - reports / moderation log / appeals tables with RLS and no direct
 *    client writes to moderation_actions
 *  - every RPC is SECURITY DEFINER, derives the actor from auth.uid(),
 *    is revoked from PUBLIC/anon and granted to authenticated only --
 *    sole exception: list_official_rooms is also granted to anon so
 *    guests can browse read-only (they still cannot join)
 *  - the client service sends no actor identifier and translates refusals
 *    (guest / unconfirmed / banned / muted) into Arabic
 *
 * Usage: node scripts/test-official-rooms.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sql = readFileSync(join(root, "supabase-chat-schema.sql"), "utf8");
const ts = readFileSync(join(root, "src/lib/supabaseChat.ts"), "utf8");

let checks = 0;
function ok(condition, label) {
  checks += 1;
  assert.ok(condition, label);
}
function includes(haystack, needle, label) {
  ok(haystack.includes(needle), `${label} (missing: ${needle})`);
}
function excludes(haystack, needle, label) {
  ok(!haystack.includes(needle), `${label} (forbidden: ${needle})`);
}

/** Slice one CREATE OR REPLACE FUNCTION body (last definition wins). */
function functionBody(source, name) {
  const start = Math.max(
    source.lastIndexOf(`CREATE OR REPLACE FUNCTION public.${name}(`),
    source.lastIndexOf(`\nCREATE FUNCTION public.${name}(`)
  );
  assert.ok(start >= 0, `function ${name} must exist`);
  const rest = source.slice(start);
  const end = rest.indexOf("$$;");
  assert.ok(end > 0, `function ${name} must terminate`);
  return rest.slice(0, end);
}

/** Slice one CREATE POLICY statement (last definition wins). */
function policyBody(source, name) {
  const marker = `CREATE POLICY "${name}"`;
  const start = source.lastIndexOf(marker);
  assert.ok(start >= 0, `policy ${name} must exist`);
  const rest = source.slice(start);
  const end = rest.indexOf(";");
  return rest.slice(0, end);
}

const section11 = sql.slice(sql.indexOf("-- 11. Official rooms"));
ok(section11.length > 1000, "schema has a section 11 for official rooms");

// ---- 1. Classification, unique index, seed --------------------------------
for (const col of [
  "room_scope text",
  "university_id text",
  "faculty_id text",
  "specialty_id text",
  "subject_id text",
  "study_year integer",
  "is_official boolean NOT NULL DEFAULT false"
]) {
  includes(section11, `ADD COLUMN IF NOT EXISTS ${col}`, `conversations column ${col}`);
}
includes(section11, "'university', 'faculty', 'specialty', 'year', 'subject'", "room_scope values");
includes(section11, "uq_conversations_official_room_scope", "partial unique index exists");
includes(section11, "WHERE is_official = true", "unique index is partial on is_official");
includes(section11, "coalesce(university_id, '')", "unique index coalesces NULL levels");

for (const seed of [
  "univ-oran-2",
  "جامعة وهران 2 — الغرفة الرسمية",
  "كلية العلوم الاجتماعية — جامعة وهران 2",
  "علوم اجتماعية — السنة الأولى ليسانس",
  "المدخل إلى علم الاجتماع",
  "intro-sociology"
]) {
  includes(section11, seed, `seed contains ${seed}`);
}
ok(
  (section11.match(/intro-sociology/g) || []).length === 1,
  "exactly one seeded subject (intro-sociology), no invented subjects"
);
includes(section11, "WHERE NOT EXISTS", "seed is idempotent (WHERE NOT EXISTS)");
includes(section11, "IS NOT DISTINCT FROM", "seed compares NULL scope levels correctly");

// ---- 2. Membership sanctions + posting gate -------------------------------
for (const col of ["muted_until timestamptz", "banned_at timestamptz", "ban_reason text"]) {
  includes(section11, `ADD COLUMN IF NOT EXISTS ${col}`, `conversation_members column ${col}`);
}

const moderatorHelper = functionBody(sql, "is_conversation_moderator");
includes(moderatorHelper, "role IN ('admin', 'moderator')", "moderator helper covers admin+moderator");
includes(moderatorHelper, "banned_at IS NULL", "banned staff lose moderator powers");

const canPost = functionBody(sql, "can_post_to_conversation");
includes(canPost, "banned_at IS NULL", "can_post rejects banned");
includes(canPost, "muted_until <= now()", "can_post rejects muted");
includes(canPost, "has_confirmed_email()", "can_post requires confirmed email in official rooms");

const confirmedHelper = functionBody(sql, "has_confirmed_email");
includes(confirmedHelper, "auth.users", "confirmed-email helper reads auth.users");
includes(confirmedHelper, "email_confirmed_at IS NOT NULL", "confirmed-email helper checks timestamp");

const insertPolicy = policyBody(sql, "msg_insert_member");
includes(insertPolicy, "can_post_to_conversation(conversation_id)", "insert policy uses posting gate");
includes(insertPolicy, "metadata = '{}'::jsonb", "insert policy keeps empty-metadata guard");
includes(insertPolicy, "'text', 'quick_reply'", "insert policy keeps client message types");
includes(insertPolicy, "'welcome', 'announcement'", "insert policy keeps institution types");
includes(insertPolicy, "is_verified_institution()", "welcome/announcement stay verified-institution only");

const leavePolicy = policyBody(sql, "cm_delete_self");
includes(leavePolicy, "banned_at IS NULL", "banned member cannot leave to erase the ban");
includes(leavePolicy, "muted_until <= now()", "muted member cannot leave to erase the mute");

// Guard trigger: role/sanctions protected, last_read_at still writable.
const guard = functionBody(sql, "guard_conversation_member_update");
for (const col of ["role", "muted_until", "banned_at", "ban_reason"]) {
  includes(guard, `NEW.${col} IS DISTINCT FROM OLD.${col}`, `guard protects ${col}`);
}
excludes(guard, "NEW.last_read_at IS DISTINCT", "guard does not block last_read_at updates");
includes(guard, "app.chat_moderation", "guard trusts only the moderation-RPC flag");
includes(guard, "current_user IN ('postgres', 'supabase_admin')", "guard flag also needs definer owner");

// ---- 3. Tables, RLS, grants ----------------------------------------------
for (const table of ["chat_reports", "moderation_actions", "moderation_appeals"]) {
  includes(section11, `CREATE TABLE IF NOT EXISTS public.${table}`, `table ${table} is idempotent`);
  includes(section11, `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`, `RLS enabled on ${table}`);
  includes(section11, `REVOKE ALL ON public.${table} FROM PUBLIC, anon, authenticated`, `grants reset on ${table}`);
}
includes(section11, "'open', 'reviewed', 'dismissed', 'actioned'", "report statuses");
includes(section11, "'open', 'upheld', 'overturned'", "appeal statuses");
includes(section11, "uq_moderation_appeals_one_open_per_action", "one open appeal per action index");
includes(section11, "GRANT SELECT ON public.moderation_actions TO authenticated", "log is read-only for clients");
excludes(section11, "GRANT SELECT, INSERT ON public.moderation_actions", "no direct insert into moderation_actions");
excludes(section11, 'CREATE POLICY "moderation_actions_insert', "no insert policy on moderation_actions");
excludes(section11, 'CREATE POLICY "moderation_actions_update', "no update policy on moderation_actions");
excludes(section11, 'CREATE POLICY "moderation_actions_delete', "no delete policy on moderation_actions");

const reportSelect = policyBody(sql, "chat_reports_select_reporter_or_staff");
includes(reportSelect, "reporter_id = auth.uid()", "report readable by reporter");
includes(reportSelect, "is_conversation_moderator(conversation_id)", "report readable by room staff");
const reportInsert = policyBody(sql, "chat_reports_insert_member");
includes(reportInsert, "reporter_id = auth.uid()", "report insert pins reporter to caller");
includes(reportInsert, "reporter_id <> reported_user_id", "no self-report via direct insert");
includes(reportInsert, "is_active_conversation_member(conversation_id)", "report insert requires active member");

const actionSelect = policyBody(sql, "moderation_actions_select_staff_or_target");
includes(actionSelect, "target_user_id = auth.uid()", "log readable by targeted member");
includes(actionSelect, "is_conversation_moderator(conversation_id)", "log readable by room staff");

const appealInsert = policyBody(sql, "moderation_appeals_insert_target");
includes(appealInsert, "appellant_id = auth.uid()", "appeal insert pins appellant to caller");
includes(appealInsert, "a.target_user_id = auth.uid()", "appeal only by targeted member");
const appealSelect = policyBody(sql, "moderation_appeals_select_appellant_or_staff");
includes(appealSelect, "appellant_id = auth.uid()", "appeal readable by appellant");

// Every policy created in section 11 is dropped first (re-runnable).
const createdPolicies = [...section11.matchAll(/CREATE POLICY "([^"]+)"/g)].map((m) => m[1]);
ok(createdPolicies.length >= 8, "section 11 creates its policies");
for (const name of createdPolicies) {
  includes(section11, `DROP POLICY IF EXISTS "${name}"`, `policy ${name} dropped before create`);
}

// ---- 4. RPCs --------------------------------------------------------------
const rpcs = {
  list_official_rooms: "()",
  join_official_room: "(uuid)",
  join_public_group_chat: "(uuid)",
  report_message: "(uuid, text)",
  report_member: "(uuid, uuid, text)",
  moderate_mute: "(uuid, uuid, integer, text)",
  moderate_unmute: "(uuid, uuid, text)",
  moderate_ban: "(uuid, uuid, text)",
  moderate_unban: "(uuid, uuid, text)",
  moderate_delete_message: "(uuid, text)",
  appoint_moderator: "(uuid, uuid, text)",
  remove_moderator: "(uuid, uuid, text)",
  resolve_report: "(uuid, text, text)",
  submit_appeal: "(uuid, text)"
};
const emailGated = new Set([
  "join_official_room",
  "report_message",
  "report_member",
  "moderate_mute",
  "moderate_unmute",
  "moderate_ban",
  "moderate_unban",
  "moderate_delete_message",
  "appoint_moderator",
  "remove_moderator",
  "resolve_report"
]);

for (const [name, signature] of Object.entries(rpcs)) {
  const body = functionBody(sql, name);
  includes(body, "SECURITY DEFINER", `${name} is SECURITY DEFINER`);
  includes(body, "SET search_path = public", `${name} pins search_path`);
  includes(body, "auth.uid()", `${name} derives actor from auth.uid()`);
  excludes(body, "p_actor", `${name} takes no actor parameter`);
  includes(
    section11,
    `REVOKE ALL ON FUNCTION public.${name}${signature} FROM PUBLIC, anon`,
    `${name} revoked from PUBLIC/anon`
  );
  if (name === "list_official_rooms") {
    includes(
      section11,
      `GRANT EXECUTE ON FUNCTION public.${name}${signature} TO authenticated, anon`,
      "list_official_rooms granted to authenticated + anon (guest browsing)"
    );
  } else {
    includes(
      section11,
      `GRANT EXECUTE ON FUNCTION public.${name}${signature} TO authenticated;`,
      `${name} granted to authenticated only`
    );
    excludes(
      section11,
      `GRANT EXECUTE ON FUNCTION public.${name}${signature} TO authenticated, anon`,
      `${name} not granted to anon`
    );
  }
  if (emailGated.has(name)) {
    includes(body, "has_confirmed_email()", `${name} requires confirmed email`);
    includes(body, "EMAIL_NOT_CONFIRMED", `${name} raises translatable unconfirmed error`);
  }
}
for (const helper of [
  "is_conversation_moderator(uuid)",
  "is_active_conversation_member(uuid)",
  "has_confirmed_email()",
  "can_post_to_conversation(uuid)"
]) {
  includes(section11, `REVOKE ALL ON FUNCTION public.${helper} FROM PUBLIC, anon`, `helper ${helper} revoked from anon`);
  includes(section11, `GRANT EXECUTE ON FUNCTION public.${helper} TO authenticated`, `helper ${helper} granted to authenticated`);
}

// Join gates.
const joinOfficial = functionBody(sql, "join_official_room");
includes(joinOfficial, "is_official = true", "join_official_room only joins official rooms");
includes(joinOfficial, "MEMBER_BANNED", "join_official_room rejects banned members");
includes(joinOfficial, "'member')", "join_official_room inserts plain member role");
excludes(joinOfficial, "'admin'", "join_official_room never grants admin");
excludes(joinOfficial, "'moderator'", "join_official_room never grants moderator");

const joinPublic = functionBody(sql, "join_public_group_chat");
includes(joinPublic, "room.is_official", "join_public_group_chat special-cases official rooms");
includes(joinPublic, "has_confirmed_email()", "join_public_group_chat gates official rooms on confirmed email");
includes(joinPublic, "MEMBER_BANNED", "join_public_group_chat rejects banned members");

const listRooms = functionBody(sql, "list_official_rooms");
excludes(listRooms, "AUTH_REQUIRED", "list_official_rooms does not reject guests (anon browsing)");
includes(listRooms, "auth.uid() IS NULL", "list_official_rooms documents NULL uid guest handling");
ok(
  (section11.match(/GRANT EXECUTE ON FUNCTION[^;]*\bTO [^;]*\banon\b/g) || []).length === 1,
  "exactly one anon EXECUTE grant in section 11 (list_official_rooms)"
);
for (const field of ["member_count", "my_role", "is_member", "is_muted", "muted_until", "is_banned", "ban_action_id", "room_scope"]) {
  includes(listRooms, field, `list_official_rooms returns ${field}`);
}

// Moderation invariants.
for (const name of ["moderate_mute", "moderate_unmute", "moderate_ban", "moderate_unban"]) {
  const body = functionBody(sql, name);
  includes(body, "is_conversation_moderator(p_conversation_id)", `${name} requires room staff`);
  includes(body, "TARGET_IS_ADMIN", `${name} cannot target an admin`);
  includes(body, "INSERT INTO public.moderation_actions", `${name} logs the action`);
  includes(body, "set_config('app.chat_moderation', 'on', true)", `${name} uses trusted guard path`);
}
const deleteMessage = functionBody(sql, "moderate_delete_message");
includes(deleteMessage, "is_conversation_moderator(msg.conversation_id)", "delete requires room staff");
includes(deleteMessage, "DELETE FROM public.messages", "delete is a real delete");
includes(deleteMessage, "INSERT INTO public.moderation_actions", "delete logs the action");

for (const name of ["appoint_moderator", "remove_moderator"]) {
  const body = functionBody(sql, name);
  includes(body, "is_conversation_admin(p_conversation_id)", `${name} is admin-only`);
  includes(body, "INSERT INTO public.moderation_actions", `${name} logs the action`);
}
includes(functionBody(sql, "appoint_moderator"), "SET role = 'moderator'", "appoint sets moderator role");
includes(functionBody(sql, "remove_moderator"), "SET role = 'member'", "remove resets to member role");

const resolveReport = functionBody(sql, "resolve_report");
includes(resolveReport, "is_conversation_moderator(report.conversation_id)", "resolve requires room staff");
includes(resolveReport, "'reviewed', 'dismissed', 'actioned'", "resolve validates status");
includes(resolveReport, "INSERT INTO public.moderation_actions", "resolve logs the action");

const appeal = functionBody(sql, "submit_appeal");
includes(appeal, "act.target_user_id IS DISTINCT FROM me", "appeal only by targeted member");
includes(appeal, "APPEAL_ALREADY_OPEN", "appeal rejects a second open appeal");
excludes(appeal, "has_confirmed_email()", "appeal stays open without confirmed email (due process)");

for (const name of ["report_message", "report_member"]) {
  const body = functionBody(sql, name);
  includes(body, "is_active_conversation_member", `${name} requires active membership`);
  includes(body, "SELF_REPORT", `${name} rejects self-report`);
}

// ---- 5. Client service ----------------------------------------------------
const tsSection = ts.slice(ts.indexOf("// ---- Official rooms & hybrid moderation ----"));
ok(tsSection.length > 1000, "supabaseChat.ts has the official-rooms section");

for (const typeName of ["OfficialRoom", "ModerationAction"]) {
  includes(tsSection, `export interface ${typeName}`, `type ${typeName} exported`);
}
const serviceFunctions = {
  fetchOfficialRooms: "list_official_rooms",
  joinOfficialRoom: "join_official_room",
  reportMessage: "report_message",
  reportMember: "report_member",
  muteMember: "moderate_mute",
  unmuteMember: "moderate_unmute",
  banMember: "moderate_ban",
  unbanMember: "moderate_unban",
  deleteMessageModerated: "moderate_delete_message",
  appointModerator: "appoint_moderator",
  removeModerator: "remove_moderator",
  submitAppeal: "submit_appeal"
};
for (const [fn, rpc] of Object.entries(serviceFunctions)) {
  includes(tsSection, `export async function ${fn}(`, `service function ${fn} exported`);
  includes(tsSection, `"${rpc}"`, `${fn} calls RPC ${rpc}`);
}
includes(tsSection, "export async function fetchModerationActions(", "fetchModerationActions exported");
includes(tsSection, '.from("moderation_actions")', "fetchModerationActions reads the log table");

// No actor identifier is ever sent by the client in the new section.
for (const forbidden of ["actor_id:", "reporter_id:", "appellant_id:", "p_actor"]) {
  excludes(tsSection, forbidden, `client never sends ${forbidden}`);
}
ok(!/\buserId\b/.test(tsSection), "new service section has no bare userId parameter");

// Arabic refusal messages for guest / unconfirmed / banned / muted.
for (const arabic of ["الضيف يتصفح", "أكّد بريدك الإلكتروني", "أنت محظور من هذه الغرفة", "أنت مكتوم مؤقتًا"]) {
  includes(tsSection, arabic, `Arabic refusal message: ${arabic}`);
}
for (const code of ["AUTH_REQUIRED", "EMAIL_NOT_CONFIRMED", "MEMBER_BANNED", "MEMBER_MUTED"]) {
  includes(tsSection, code, `client translates ${code}`);
}

console.log(`test-official-rooms: ${checks} checks passed`);
