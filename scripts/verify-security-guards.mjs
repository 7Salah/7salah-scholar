// Ported from PR #1 and adapted 2026-12-21 to the integration branch:
// main's socialAuth actor layer replaces PR #1's requireAuth/req.user shape,
// group tasks/challenge/leaderboard and the ai-api Edge function are deferred
// or rejected by decision, so their assertions were replaced with the
// equivalent current invariants (documented inline where they differ).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
const firestoreRules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");
const firestoreService = await readFile(new URL("../src/research/firestoreService.ts", import.meta.url), "utf8");
const usageAnalytics = await readFile(new URL("../src/usage-analytics.ts", import.meta.url), "utf8");
const networkClient = await readFile(new URL("../network.js", import.meta.url), "utf8");
const roomsClient = await readFile(new URL("../rooms.js", import.meta.url), "utf8");
const liveVoice = await readFile(new URL("../live-voice.ts", import.meta.url), "utf8");
const researchApi = await readFile(new URL("../src/research-api.ts", import.meta.url), "utf8");
const communityClient = await readFile(new URL("../src/tabs/CommunityTab.tsx", import.meta.url), "utf8");
const groupsClient = await readFile(new URL("../groups.js", import.meta.url), "utf8");
const institutionsApi = await readFile(new URL("../src/institutions-api.ts", import.meta.url), "utf8");
const discoverClient = await readFile(new URL("../discover.js", import.meta.url), "utf8");
const rankClient = await readFile(new URL("../rank.js", import.meta.url), "utf8");
const socialClient = await readFile(new URL("../social.js", import.meta.url), "utf8");
const chatService = await readFile(new URL("../src/lib/supabaseChat.ts", import.meta.url), "utf8");
assert.match(firestoreRules, /'completedStudySteps'/, "Firestore saved briefs must allow completedStudySteps");
assert.match(firestoreRules, /completedStudySteps is list && data\.completedStudySteps\.size\(\) <= 100/,
  "Firestore must bound completedStudySteps to the client-supported maximum");
assert.match(firestoreRules, /affectedKeys\(\)\.hasOnly\(\['levelCache', 'followUps', 'studyPlan', 'completedStudySteps', 'brief', 'level', 'updatedAt'\]\)/,
  "Firestore saved-brief updates must allow completedStudySteps to change");
assert.match(firestoreService, /\.slice\(0, 100\)/,
  "Saved-brief client payload must keep completedStudySteps within the rules limit");
const accountDeletionService = await readFile(new URL("../src/research/firestoreService.ts", import.meta.url), "utf8");
const accountDeletionClient = await readFile(new URL("../src/profile/components/AccountSettingsTab.tsx", import.meta.url), "utf8");
const accountRoutes = await readFile(new URL("../src/account-routes.ts", import.meta.url), "utf8");
const accountDeletionStart = accountDeletionService.indexOf("export async function deleteUserFirestoreDataFromDb");
const accountDeletionNextExport = accountDeletionService.indexOf("\nexport ", accountDeletionStart + 1);
const accountDeletionEnd = accountDeletionNextExport > accountDeletionStart
  ? accountDeletionNextExport
  : accountDeletionService.length;
assert.ok(accountDeletionStart >= 0 && accountDeletionEnd > accountDeletionStart,
  "Account deletion database helper must be isolatable");
const accountDeletionBlock = accountDeletionService.slice(accountDeletionStart, accountDeletionEnd);
assert.match(accountDeletionBlock, /while \(true\)/,
  "Account deletion must drain user subcollections in repeated bounded batches");
assert.match(accountDeletionBlock, /limit\(200\)/,
  "Account deletion must keep each Firestore batch bounded");
assert.match(accountDeletionService, /deleteAllUserFirestoreData\(uid: string\): Promise<void>[\s\S]*deleteUserFirestoreDataFromDb\(db, uid\)/,
  "Public account deletion entry point must delegate to the tested database helper");
assert.doesNotMatch(accountDeletionClient, /deleteAllUserFirestoreData\(uid\)[\s\S]{0,120}\} catch \{\}/,
  "Account deletion must not silently ignore Firestore cleanup failures");
const profileDeleteFlowStart = accountDeletionClient.indexOf("const handleDeleteAccount");
const profileDeleteFlowEnd = accountDeletionClient.indexOf("const levelOptions", profileDeleteFlowStart);
assert.ok(profileDeleteFlowStart >= 0 && profileDeleteFlowEnd > profileDeleteFlowStart,
  "Profile account deletion flow must be isolatable");
const profileDeleteFlow = accountDeletionClient.slice(profileDeleteFlowStart, profileDeleteFlowEnd);
assert.ok(
  profileDeleteFlow.indexOf("fsService.deleteAllUserFirestoreData(uid)") >= 0 &&
  profileDeleteFlow.indexOf("deleteServerAccountData(") > profileDeleteFlow.indexOf("fsService.deleteAllUserFirestoreData(uid)") &&
  profileDeleteFlow.indexOf("deleteCurrentAuthUser()") > profileDeleteFlow.indexOf("deleteServerAccountData("),
  "Profile deletion must clean Firestore, then server data, then Firebase Auth identity"
);
const accountDeleteStart = accountRoutes.indexOf('app.delete("/api/account/me"');
const accountDeleteEnd = accountRoutes.indexOf("// ---- Waitlist", accountDeleteStart);
assert.ok(accountDeleteStart >= 0 && accountDeleteEnd > accountDeleteStart,
  "Account deletion route must be isolatable");
const accountDeleteRoute = accountRoutes.slice(accountDeleteStart, accountDeleteEnd);
// Adapted 2026-12-21: main inlines the SQL deletion transaction in the route
// (and additionally decrements institution member counts), so assert on the
// route block instead of PR #1's extracted deleteSqlAccountData helper.
assert.match(accountDeleteRoute, /db\.transaction\(async \(tx\)/,
  "SQL account deletion must use one transaction");
assert.match(accountDeleteRoute, /\.delete\(institutionMembers\)[\s\S]*?institutionMembers\.memberKey, uid/,
  "SQL account deletion must remove Firebase-UID keyed institution memberships");
assert.match(accountDeleteRoute, /tx\.delete\(sqlUsers\)\.where\(eq\(sqlUsers\.uid, uid\)\)/,
  "SQL account deletion must remove the SQL identity row");
assert.match(accountDeleteRoute, /deleteUserAnalyticsData\(uid, email\)/);
assert.match(accountDeleteRoute, /res\.status\(503\)\.json\([\s\S]*ACCOUNT_DELETION_RETRY/);
assert.doesNotMatch(accountDeleteRoute, /catch \{\s*\/\/ Ignore if SQL user row/);

assert.match(networkClient, /getFreshIdToken\(\)/);
assert.match(networkClient, /type:"hello",\s*token/);
assert.match(networkClient, /msg\.type==="hello:ack"/);

assert.match(liveVoice, /let liveConnectPending = false/);
assert.match(liveVoice, /if \(!liveConnectPending\) \{\s*void settleLiveQuota\(liveSessionStarted\)/);
const liveReservationIndex = liveVoice.indexOf("quotaRequestId = quota.requestId;");
const liveEarlyCloseIndex = liveVoice.indexOf("if (closed)", liveReservationIndex);
const liveRateLimitIndex = liveVoice.indexOf("const now = Date.now();", liveReservationIndex);
assert.ok(liveReservationIndex >= 0 && liveEarlyCloseIndex > liveReservationIndex && liveRateLimitIndex > liveEarlyCloseIndex,
  "Live Voice must release a reservation if the socket closed while reserve RPC was pending");
assert.match(liveVoice, /liveConnectPending = true/);
assert.match(liveVoice, /liveConnectPending = false;\s*liveSessionStarted = true/);
assert.match(liveVoice, /catch \(err: any\) \{\s*liveConnectPending = false;/);
const liveProviderFallbackStart = liveVoice.indexOf("} catch (betaErr: any) {");
const liveProviderFallbackEnd = liveVoice.indexOf("session = await connectWithVersion(\"v1alpha\");", liveProviderFallbackStart);
assert.ok(liveProviderFallbackStart >= 0 && liveProviderFallbackEnd > liveProviderFallbackStart,
  "Live Voice provider fallback branch must be present");
const liveProviderFallback = liveVoice.slice(liveProviderFallbackStart, liveProviderFallbackEnd);
assert.match(liveProviderFallback, /if \(closed\) \{\s*liveConnectPending = false;\s*await settleLiveQuota\(false\)/,
  "Closed socket during failed primary provider connect must release its pending quota reservation");


function routeBlock(method, route, nextMarker) {
  const start = source.indexOf(`app.${method}("${route}"`);
  assert.notEqual(start, -1, `Missing route: ${method} ${route}`);
  const end = source.indexOf(nextMarker, start);
  assert.notEqual(end, -1, `Could not isolate route block: ${method} ${route}`);
  return source.slice(start, end);
}

const adminVerification = source.slice(source.indexOf("const ensureAdminVerifiedInDirectory"), source.indexOf('app.get("/api/admin/overview"'));
assert.match(adminVerification, /store\.profiles\[uid\]/);
assert.doesNotMatch(adminVerification, /username\.toLowerCase\(\)\s*===\s*"208sportiv"/);
const roomCreate = routeBlock("post", "/api/rooms", 'app.delete("/api/rooms/:id"');
assert.match(roomCreate, /socialAuth\.requireActor\(req, res\)/);
assert.match(roomCreate, /hostId:\s*actor\.uid/);
assert.match(roomCreate, /hostName:\s*cleanStr\(prof\?\.name \|\| actor\.name/);
assert.match(roomCreate, /hostHandle:\s*cleanHandle\(prof\?\.username/);
assert.doesNotMatch(roomCreate, /hostName:\s*cleanStr\(req\.body/);
assert.doesNotMatch(roomCreate, /hostHandle:\s*cleanHandle\(req\.body/);

const roomDelete = routeBlock("delete", "/api/rooms/:id", '// ---- Collaborative Community Feed');
assert.match(roomDelete, /socialAuth\.requireActor\(req, res\)/);
assert.match(roomDelete, /canDeleteRoom\(actor, store\.rooms\[idx\]\.hostId\)/);
assert.doesNotMatch(roomDelete, /req\.query\.peerId|req\.body\?\.peerId/);

const postDelete = routeBlock("delete", "/api/community/posts/:id", 'app.get("/api/community/influencers"');
assert.match(postDelete, /socialAuth\.requireActor\(req, res\)/);
assert.match(postDelete, /canDeletePost\(actor, store\.posts\[idx\]\.userId\)/);
assert.doesNotMatch(postDelete, /req\.query\.userId|req\.body\?\.userId/);

const groupCreate = routeBlock("post", "/api/groups", 'app.post("/api/groups/join"');
assert.match(groupCreate, /socialAuth\.requireActor\(req, res\)/);
assert.match(groupCreate, /const creatorId = actor\.uid/);

const groupRead = routeBlock("get", "/api/groups/:id/messages", 'app.post("/api/groups/:id/messages"');
assert.match(groupRead, /socialAuth\.resolveOptionalActor\(req\)/);
assert.match(groupRead, /group\.visibility\s*===\s*"private"/);
assert.match(groupRead, /canAccessPrivateGroup\(authRes\.actor, group\)/);

const groupWrite = routeBlock("post", "/api/groups/:id/messages", '// ---- HTTP + WebSocket Server');
assert.match(groupWrite, /socialAuth\.requireActor\(req, res\)/);
assert.match(groupWrite, /canAccessPrivateGroup\(actor, group\)/);
assert.match(groupWrite, /userId:\s*actor\.uid/);
assert.match(groupWrite, /hasIdentityMismatch\(req\.body\?\.userId, actor\.uid\)/);

const roomRead = routeBlock("get", "/api/rooms/:idOrCode", 'app.post("/api/rooms"');
assert.match(roomRead, /socialAuth\.resolveOptionalActor\(req\)/);
assert.match(roomRead, /room\.visibility\s*===\s*"private"/);
assert.match(roomRead, /canAccessPrivateRoom\(authRes\.actor, room\.hostId\)/);


const publicDirectory = routeBlock("get", "/api/directory", 'app.get("/api/directory/:idOrHandle"');
assert.doesNotMatch(publicDirectory, /dailyXp|dailyLimit/);

const publicProfile = routeBlock("get", "/api/directory/:idOrHandle", '// ---- Verified Admin Moderation & Overview APIs ----');
assert.match(publicProfile, /socialAuth\.resolveOptionalActor\(req\)/);
assert.match(publicProfile, /const isOwner = Boolean\(authRes\.actor && authRes\.actor\.uid === profile\.id\)/);
assert.match(publicProfile, /\.\.\.\(isOwner \? \{ dailyXp: snap\.dailyXp, dailyLimit: snap\.dailyLimit \} : \{\}\)/);

const publicInfluencers = routeBlock("get", "/api/community/influencers", '// ---- Public & Private Academic Groups ----');
assert.doesNotMatch(publicInfluencers, /dailyXp|dailyLimit/);
const visitorProfileClient = await readFile(new URL("../src/profile/profileService.ts", import.meta.url), "utf8");
assert.match(visitorProfileClient, /const authTokenForSelf = await getFreshIdToken\(\)\.catch\(\(\) => null\)/);
assert.match(visitorProfileClient, /headers: \{ Authorization: `Bearer \$\{authTokenForSelf\}` \}/);

assert.match(discoverClient, /from\("profiles"\)\.select\("id,username,name,field,university,avatar_url,verified,researcher_uid"\)/);
assert.doesNotMatch(discoverClient, /from\("profiles"\)\.select\("\*"\)/);
assert.doesNotMatch(rankClient, /from\("profiles"\)\.select\("\*"\)/);
assert.doesNotMatch(socialClient, /from\("profiles"\)\.select\("\*"\)/);
assert.match(socialClient, /from\("profiles"\)\.select\("id,username,name,full_name,field,university,avatar_url,verified,academic_level,level_set,level_verified,hide_rank,points,is_admin"\)/);
assert.match(rankClient, /select\("id,academic_level,level_set,level_verified,hide_rank,points,name,username,university,verified,avatar_url"\)/);

const chatDirectoryStart = chatService.indexOf("export async function fetchChatDirectory");
const chatDirectoryEnd = chatService.indexOf("export async function", chatDirectoryStart + 20);
assert.ok(chatDirectoryStart >= 0 && chatDirectoryEnd > chatDirectoryStart, "Chat directory fetch must be isolatable");
const chatDirectory = chatService.slice(chatDirectoryStart, chatDirectoryEnd);
const chatDirectoryProjection = chatService.slice(
  chatService.indexOf("const PROFILE_DIRECTORY_COLS"),
  chatService.indexOf("const PROFILE_SELECT_COLS")
);
assert.doesNotMatch(chatDirectoryProjection, /welcome_message|quick_replies/);
assert.match(chatDirectory, /\.select\(PROFILE_DIRECTORY_COLS\)/);
assert.doesNotMatch(chatDirectory, /\.select\(PROFILE_SELECT_COLS\)/);
const chatProfileFetch = chatService.slice(
  chatService.indexOf("export async function fetchMyChatProfile"),
  chatDirectoryStart
);
assert.match(chatProfileFetch, /\.select\(PROFILE_SELECT_COLS\)/);
const chatPeerHydration = chatService.slice(chatService.indexOf("const memberTable ="), chatService.indexOf("if (!peerRes.error && peerRes.data)"));
assert.match(chatPeerHydration, /profiles\(\$\{PROFILE_SELECT_COLS\}\)/);

const directoryUpsert = routeBlock("post", "/api/directory/upsert", '// ---- Peer-to-Peer Academic Connection Requests ----');
assert.match(directoryUpsert, /socialAuth\.requireActor\(req, res\)/);
assert.match(directoryUpsert, /const id = actor\.isAdmin && requestedId \? requestedId : actor\.uid/);
assert.match(directoryUpsert, /IDENTITY_MISMATCH/);
assert.doesNotMatch(directoryUpsert, /username\.toLowerCase\(\)\s*===\s*"208sportiv"/);

const postCreate = routeBlock("post", "/api/community/posts", 'app.post("/api/community/posts/:id/view"');
assert.match(postCreate, /socialAuth\.requireActor\(req, res\)/);
assert.match(postCreate, /const userId = actor\.uid/);
assert.match(postCreate, /hasIdentityMismatch\(req\.body\?\.userId, actor\.uid\)/);

const mediaUpload = routeBlock("post", "/api/community/media", 'app.post("/api/community/posts"');
const mediaQuota = await readFile(new URL("../src/lib/mediaUploadQuota.ts", import.meta.url), "utf8");
assert.match(mediaQuota, /MEDIA_DAILY_UPLOAD_LIMIT = 20/);
assert.match(mediaQuota, /MEDIA_DAILY_BYTE_LIMIT = 100 \* 1024 \* 1024/);
assert.match(mediaUpload, /MEDIA_DAILY_QUOTA_EXCEEDED/);
assert.match(mediaUpload, /store\.mediaUploadUsage\[ownerUid\]/);
// Deployment decision 2026-12-22 (Pages + Render, Workers stopped):
// CORS trusts only the explicit official origin set (https://7salah.github.io
// plus CORS_ORIGINS) and localhost for development; hosting-platform
// suffixes are not trusted. JSON parsing is small globally (2mb) and the
// large media parsers mount only after an authentication check.
assert.match(source, /app\.use\("\/api", applyCorsHeaders\)/);
assert.match(source, /"https:\/\/7salah\.github\.io"/);
assert.doesNotMatch(source, /endsWith\("\.(?:run\.app|onrender\.com|pages\.dev|github\.io)"\)/);
assert.match(source, /app\.use\(express\.json\(\{ limit: "2mb" \}\)\)/);
assert.doesNotMatch(source, /^\s*app\.use\(express\.json\(\{ limit: "30mb" \}\)\);$/m);
const mediaParserMount = source.indexOf('"/api/community/media",');
assert.ok(mediaParserMount >= 0, "media parser mount must exist");
assert.match(
  source.slice(mediaParserMount, mediaParserMount + 200),
  /requireMediaUploadAuth,\s*express\.json\(\{ limit: "30mb" \}\)/
);
assert.ok(
  mediaParserMount < source.indexOf('app.use(express.json({ limit: "2mb" }))'),
  "authenticated media parser must mount before the small global parser"
);
assert.match(mediaUpload, /const ownerUid = authRes\.user\.uid/);
assert.match(mediaUpload, /verifyMediaMagicBytes\(buf, mime\)/);

const corsResolver = source.slice(
  source.indexOf("const resolveAllowedCorsOrigin"),
  source.indexOf("const applyCorsHeaders")
);
assert.match(corsResolver, /explicitCorsOrigins\.has\(normalized\)/);

const postLike = routeBlock("post", "/api/community/posts/:id/like", 'app.post("/api/community/posts/:id/comments"');
assert.match(postLike, /socialAuth\.requireActor\(req, res\)/);
assert.match(postLike, /const userId = actor\.uid/);
assert.match(postLike, /hasIdentityMismatch\(req\.body\?\.userId, actor\.uid\)/);

const postComment = routeBlock("post", "/api/community/posts/:id/comments", 'app.delete("/api/community/posts/:id"');
assert.match(postComment, /socialAuth\.requireActor\(req, res\)/);
assert.match(postComment, /userId: actor\.uid/);
assert.match(postComment, /hasIdentityMismatch\(req\.body\?\.userId, actor\.uid\)/);

const connectionRead = routeBlock("get", "/api/connections", 'app.post("/api/connections/request"');
assert.match(connectionRead, /socialAuth\.requireActor\(req, res, \{ rejectBanned: false \}\)/);
// Non-admin callers may only read their own connections; a requested peerId
// that differs from the verified actor is rejected (admin exception only).
assert.match(connectionRead, /!actor\.isAdmin && hasIdentityMismatch\(requestedPeerId, actor\.uid\)/);
assert.match(connectionRead, /const peerId = actor\.isAdmin && requestedPeerId \? requestedPeerId : actor\.uid/);

const connectionRequest = routeBlock("post", "/api/connections/request", 'app.post("/api/connections/respond"');
assert.match(connectionRequest, /socialAuth\.requireActor\(req, res\)/);
assert.match(connectionRequest, /const fromId = actor\.uid/);
assert.match(connectionRequest, /hasIdentityMismatch\(req\.body\?\.fromId, actor\.uid\)/);

const connectionRespond = routeBlock("post", "/api/connections/respond", '// ---- Study Rooms & Scheduling ----');
assert.match(connectionRespond, /socialAuth\.requireActor\(req, res\)/);
assert.match(connectionRespond, /const peerId = actor\.uid/);
assert.match(connectionRespond, /rec\.toId !== peerId && rec\.fromId !== peerId/);

const roomList = routeBlock("get", "/api/rooms", 'app.get("/api/rooms/:idOrCode"');
assert.match(roomList, /socialAuth\.resolveOptionalActor\(req\)/);
assert.match(roomList, /canAccessPrivateRoom\(authRes\.actor, r\.hostId\)/);
assert.doesNotMatch(roomList, /req\.query\.peerId/);

const postView = routeBlock("post", "/api/community/posts/:id/view", 'app.post("/api/community/posts/:id/like"');
assert.match(postView, /socialAuth\.resolveOptionalActor\(req\)/);
assert.match(postView, /const verifiedUid = authRes\.actor\?\.uid/);
assert.doesNotMatch(postView, /req\.body\?\.viewerId/);

const groupJoin = routeBlock("post", "/api/groups/join", 'app.get("/api/groups/:id/messages"');
assert.match(groupJoin, /socialAuth\.requireActor\(req, res\)/);
assert.match(groupJoin, /const userId = actor\.uid/);
assert.match(groupJoin, /hasIdentityMismatch\(req\.body\?\.userId, actor\.uid\)/);
assert.match(groupJoin, /timingSafeCodeMatch\(group\.inviteCode, inviteCode\)/);

// Deferred by Salah's decision (2026-12-21): group tasks, understanding
// challenge and weekly leaderboard return only after the Oran 2 room pilot
// is proven. Until then their routes must stay absent, not half-wired.
assert.doesNotMatch(source, /\/api\/groups\/:id\/tasks/);
assert.match(communityClient, /body: JSON\.stringify\(\{ groupId: group\.id \}\)/);
assert.match(communityClient, /isVerifiedMember/);

const adminClaimStart = institutionsApi.indexOf('app.post("/api/admin/institutions/claim"');
const adminClaimEnd = institutionsApi.indexOf('app.post("/api/admin/institutions", requireAdmin', adminClaimStart);
assert.ok(adminClaimStart >= 0 && adminClaimEnd > adminClaimStart, "Admin bootstrap route must exist and be isolatable");
const adminClaim = institutionsApi.slice(adminClaimStart, adminClaimEnd);
assert.match(institutionsApi, /import \{ isConfiguredAdminEmail \} from "\.\/account-routes\.ts"/);
assert.match(adminClaim, /isConfiguredAdminEmail\(email, req\.user!\.email_verified\)/);
assert.match(adminClaim, /ADMIN_BOOTSTRAP_DISABLED/);
assert.match(adminClaim, /Initial admin has already been claimed/);


const institutionListRoute = institutionsApi.slice(
  institutionsApi.indexOf('app.get("/api/institutions"'),
  institutionsApi.indexOf('app.get("/api/institutions/facets"')
);
assert.match(institutionListRoute, /resolveOptionalFirebaseUser\(req\)/);
assert.match(institutionListRoute, /const verifiedMemberKey = fbUser\?\.uid/);
assert.doesNotMatch(institutionListRoute, /req\.query\.memberKey/);

const institutionDetailRoute = institutionsApi.slice(
  institutionsApi.indexOf('app.get("/api/institutions/:idOrSlug"'),
  institutionsApi.indexOf('app.post("/api/institutions/:idOrSlug/join"')
);
assert.match(institutionDetailRoute, /memberName: institutionMembers\.memberName/);
assert.doesNotMatch(institutionDetailRoute, /\.select\(\)\s*\.from\(institutionMembers\)/);
assert.match(institutionDetailRoute, /const verifiedMemberKey = fbUser\?\.uid/);
assert.doesNotMatch(institutionDetailRoute, /req\.query\.memberKey/);

// Adapted 2026-12-21: join/leave are wired through the verified-member
// handler factory; the memberKey is derived inside it from the verified
// Firebase uid, never from the request body or query.
assert.match(institutionsApi, /membershipHandlers\.requireVerifiedMember,\s*\n\s*membershipHandlers\.handleJoin/);
assert.match(institutionsApi, /membershipHandlers\.requireVerifiedMember,\s*\n\s*membershipHandlers\.handleLeave/);
assert.doesNotMatch(institutionsApi, /req\.body\?\.memberKey|req\.query\.memberKey/);

const universitiesClient = await readFile(new URL("../src/tabs/UniversitiesTab.tsx", import.meta.url), "utf8");
assert.doesNotMatch(universitiesClient, /actor\.memberKey|memberKey:\s*actor\.memberKey/);
assert.match(universitiesClient, /"\/api\/institutions"/);
// Institution join is token-authenticated and sends no memberKey identity.
assert.match(visitorProfileClient, /\/api\/institutions\/\$\{encodeURIComponent\(profile\.institutionSlug\)\}\/join/);
assert.doesNotMatch(visitorProfileClient, /memberKey/);

assert.match(usageAnalytics, /export function extractClientIp\(req: Request\)/);
const extractIpBlock = usageAnalytics.slice(
  usageAnalytics.indexOf("export function extractClientIp"),
  usageAnalytics.indexOf("function hashKey")
);
assert.match(extractIpBlock, /req\.ip/);
assert.doesNotMatch(extractIpBlock, /req\.headers\["x-forwarded-for"\]/);

console.log("Security route guard checks passed.");

const websocket = source.slice(source.indexOf('wss.on("connection"'), source.indexOf("const heartbeat"));
assert.match(liveVoice, /new WebSocketServer\(\{ noServer: true, maxPayload: 64 \* 1024 \}\)/);
assert.match(liveVoice, /adminAuth\.verifyIdToken\(token\)/);
assert.match(liveVoice, /msg\.type !== "auth"/);
assert.match(liveVoice, /activeLiveUids\.has\(uid\)/);
assert.match(liveVoice, /MAX_LIVE_STARTS_PER_WINDOW/);
assert.match(liveVoice, /GEMINI_API_KEY \|\| ""/);
assert.doesNotMatch(liveVoice, /VITE_GEMINI_API_KEY/);
assert.doesNotMatch(researchApi, /VITE_GEMINI_API_KEY/);
const aiResearch = await readFile(new URL("../ai-research.ts", import.meta.url), "utf8");
const aiQuota = await readFile(new URL("../src/ai-quota.ts", import.meta.url), "utf8");
const aiQuotaMigration = await readFile(new URL("../supabase/migrations/20261217000100_ai_authenticated_trial_and_quota.sql", import.meta.url), "utf8");
// The ai-api Edge function was rejected 2026-12-21: it duplicates the
// server ai-research routes, is not wired to any client, and would add a
// second quota/auth surface. It stays only on the PR #1 branch.
const aiClient = await readFile(new URL("../ai.js", import.meta.url), "utf8");
const appSearchClient = await readFile(new URL("../app.js", import.meta.url), "utf8");
const webGroundingClient = appSearchClient.slice(
  appSearchClient.indexOf("async function fetchWebGrounding"),
  appSearchClient.indexOf("\\nasync function doSearch", appSearchClient.indexOf("async function fetchWebGrounding"))
);
assert.match(webGroundingClient, /ScholarAuth\.getFreshIdToken\(\)/);
assert.match(webGroundingClient, /headers\["Authorization"\]="Bearer "\+firebaseToken/);
assert.doesNotMatch(webGroundingClient, /SC\.sb\.auth\.getSession/);

assert.match(aiClient, /function createAiIdempotencyKey\(\)/);
assert.match(aiClient, /const idempotencyKey=createAiIdempotencyKey\(\)/);
assert.match(aiClient, /bytes\[6\]=\(bytes\[6\]&0x0f\)\|0x40/);
assert.match(aiClient, /bytes\[8\]=\(bytes\[8\]&0x3f\)\|0x80/);
assert.doesNotMatch(aiClient, /crypto\.randomUUID\(\)\s*:\s*uid\(\)/);

// Guards are flag-gated on this branch: strict auth applies when enabled.
assert.match(aiResearch, /import \{ requireAuth as requireAuthStrict \} from "\.\/src\/middleware\/auth\.ts"/);
assert.match(aiResearch, /aiQuotaGuardsEnabled\(\) \? requireAuthStrict\(req, res, next\) : next\(\)/);
for (const route of [
  "/api/ai/web-grounding",
  "/api/ai/research",
  "/api/ai/analyze",
  "/api/ai/flashcards",
  "/api/ai/maps-grounding"
]) {
  assert.match(
    aiResearch,
    new RegExp('app\\.post\\("' + route + '",\\s*requireAuth\\s*,\\s*requireAiQuota\\(')
  );
}
const aiHeaderBlock = aiClient.slice(
  aiClient.indexOf("async function getAiHeaders"),
  aiClient.indexOf("async function postAiJson")
);
assert.match(aiHeaderBlock, /ScholarAuth\.getFreshIdToken\(\)/);
assert.match(aiHeaderBlock, /AUTH_REQUIRED/);
assert.doesNotMatch(aiHeaderBlock, /SC\.sb\.auth\.getSession/);
assert.doesNotMatch(aiHeaderBlock, /access_token/);
assert.doesNotMatch(aiResearch, /VITE_GEMINI_API_KEY/);
assert.match(aiResearch, /import \{ aiQuotaGuardsEnabled, requireAiQuota \} from "\.\/src\/ai-quota\.ts"/);
assert.match(aiQuota, /reserve_ai_request/);
assert.match(aiQuota, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(aiQuota, /rest\/v1\/rpc/);
assert.doesNotMatch(aiQuota, /createPool/);
assert.match(aiQuota, /AI_QUOTA_UNAVAILABLE/);
assert.match(aiQuota, /for \(let attempt = 0; attempt < 3; attempt\+\+\)/);
assert.match(liveVoice, /quotaSettlementPromise/);
assert.match(liveVoice, /liveSessionStarted/);
assert.match(aiQuotaMigration, /trial_consumed_at/);
assert.match(aiQuotaMigration, /length\(trim\(p_feature\)\) < 1/);
assert.match(aiQuotaMigration, /Keep the same per-account lock order as reserve_ai_request/);
assert.match(aiQuotaMigration, /used_units >= 0/);
assert.match(aiQuotaMigration, /for update/i);
assert.match(aiQuotaMigration, /grant execute on function public\.reserve_ai_request.*service_role/i);
for (const feature of ["web_grounding", "research", "analyze", "flashcards", "maps_grounding"]) {
  assert.match(aiResearch, new RegExp('requireAiQuota\\("' + feature + '"\\)'));
}
// Companion quota is deferred with AI_QUOTA_GUARDS_ENABLED activation
// (Salah's decision); the route must at least stay authenticated.
assert.match(source, /app\.post\("\/api\/sql\/companion", requireAuth, async/);
assert.match(liveVoice, /reserveAiRequest\(uid, "live_voice"\)/);
assert.match(liveVoice, /settleAiRequest/);
assert.match(aiQuotaMigration, /duplicate_request/);

assert.doesNotMatch(source, /process\.env\.API_KEY\s*\|\|\s*process\.env\.VITE_GEMINI_API_KEY/);
assert.match(source, /const altKey = process\.env\.API_KEY/);
assert.match(source, /new WebSocketServer\(\{ noServer: true, maxPayload: 256 \* 1024 \}\)/);
assert.match(websocket, /socialAuth\.resolveOptionalActor\(/);
assert.match(websocket, /peer\.authenticated = true/);
assert.match(websocket, /peer\.name = cleanStr\(stored\?\.name \|\| authRes\.actor\.name/);
assert.match(websocket, /peer\.field = cleanStr\(stored\?\.field \|\| ""/);
assert.doesNotMatch(websocket, /peer\.name = cleanStr\(msg\.name/);
assert.doesNotMatch(websocket, /peer\.handle = cleanHandle\(msg\.handle/);
assert.doesNotMatch(websocket, /peer\.field = cleanStr\(msg\.field/);
assert.doesNotMatch(websocket, /peer\.university = cleanStr\(msg\.university/);
assert.doesNotMatch(websocket, /level: cleanStr\(msg\.level/);
assert.match(websocket, /peer\.peerId = authRes\.actor\.uid/);
assert.doesNotMatch(websocket, /msg\.peerId = uid/);
assert.match(websocket, /room\.visibility === "private"/);
assert.match(websocket, /timingSafeCodeMatch\(room\.code, inviteCandidate\)/);
assert.match(websocket, /canAccessPrivateGroup\(peer\.actor, linkedGroup\)/);
assert.match(source, /DIRECT_CALL_INVITE_LIMIT = 5/);
assert.match(source, /call:rate-limited/);
assert.match(websocket, /if \(msg\.type === "call:invite"\)/);
assert.match(websocket, /windowState\.count >= DIRECT_CALL_INVITE_LIMIT/);
assert.match(websocket, /toPeerId === peer\.peerId/);
assert.match(websocket, /store\.connections\.some\(\s*\(connection\)/);
assert.match(websocket, /connection\.status === "accepted"/);
assert.match(websocket, /type: "call:forbidden"/);
assert.match(networkClient, /msg\.type==="call:forbidden"/);
assert.match(networkClient, /msg\.type==="call:rate-limited"/);
assert.match(groupsClient, /joinPrivate=async/);
assert.match(groupsClient, /Net\.apiPost\("\/api\/groups\/join",\{inviteCode:code/);
assert.match(roomsClient, /inviteCode:detail\.room\.visibility==="private"\?resolved:undefined/);
assert.match(websocket, /peer\.rooms\.has\(roomId\)/);
assert.doesNotMatch(websocket, /const nextId = cleanStr\(msg\.peerId/);
