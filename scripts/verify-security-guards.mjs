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
assert.doesNotMatch(accountDeletionClient, /deleteAllUserFirestoreData\(user\.uid\)[\s\S]{0,120}\} catch \{\}/,
  "Account deletion must not silently ignore Firestore cleanup failures");
const profileDeleteFlowStart = accountDeletionClient.indexOf("const handleDeleteAccount");
const profileDeleteFlowEnd = accountDeletionClient.indexOf("const levelOptions", profileDeleteFlowStart);
assert.ok(profileDeleteFlowStart >= 0 && profileDeleteFlowEnd > profileDeleteFlowStart,
  "Profile account deletion flow must be isolatable");
const profileDeleteFlow = accountDeletionClient.slice(profileDeleteFlowStart, profileDeleteFlowEnd);
assert.ok(
  profileDeleteFlow.indexOf("deleteAllUserFirestoreData(user.uid)") >= 0 &&
  profileDeleteFlow.indexOf("deleteServerAccountData(") > profileDeleteFlow.indexOf("deleteAllUserFirestoreData(user.uid)") &&
  profileDeleteFlow.indexOf("deleteCurrentAuthUser()") > profileDeleteFlow.indexOf("deleteServerAccountData("),
  "Profile deletion must clean Firestore, then server data, then Firebase Auth identity"
);
const accountDeleteStart = accountRoutes.indexOf('app.delete("/api/account/me"');
const accountDeleteEnd = accountRoutes.indexOf("// ---- Waitlist", accountDeleteStart);
assert.ok(accountDeleteStart >= 0 && accountDeleteEnd > accountDeleteStart,
  "Account deletion route must be isolatable");
const accountDeleteRoute = accountRoutes.slice(accountDeleteStart, accountDeleteEnd);
const sqlAccountDeleteStart = accountRoutes.indexOf("export async function deleteSqlAccountData");
const sqlAccountDeleteEnd = accountRoutes.indexOf("\\n}", sqlAccountDeleteStart);
assert.ok(sqlAccountDeleteStart >= 0 && sqlAccountDeleteEnd > sqlAccountDeleteStart,
  "SQL account deletion helper must be isolatable");
const sqlAccountDeleteHelper = accountRoutes.slice(sqlAccountDeleteStart, sqlAccountDeleteEnd);
assert.match(sqlAccountDeleteHelper, /db\.transaction\(async \(tx\)/,
  "SQL account deletion must use one transaction");
assert.match(sqlAccountDeleteHelper, /tx\.delete\(institutionMembers\).*memberKey, uid/,
  "SQL account deletion must remove Firebase-UID keyed institution memberships");
assert.match(sqlAccountDeleteHelper, /tx\.delete\(sqlUsers\).*sqlUsers\.uid, uid/,
  "SQL account deletion must remove the SQL identity row");
assert.match(accountDeleteRoute, /await deleteSqlAccountData\(uid\)/);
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
assert.match(roomCreate, /requireAuth/);
assert.match(roomCreate, /hostId:\s*req\.user!\.uid/);
assert.match(roomCreate, /hostName:\s*authenticatedName/);
assert.match(roomCreate, /hostHandle:\s*authenticatedHandle/);
assert.match(roomCreate, /authenticatedProfile\?\.name/);
assert.match(roomCreate, /authenticatedProfile\?\.username/);
assert.doesNotMatch(roomCreate, /hostName:\s*cleanStr\(req\.body/);
assert.doesNotMatch(roomCreate, /hostHandle:\s*cleanHandle\(req\.body/);

const roomDelete = routeBlock("delete", "/api/rooms/:id", '// ---- Collaborative Community Feed');
assert.match(roomDelete, /requireAuth/);
assert.match(roomDelete, /store\.rooms\[idx\]\.hostId\s*!==\s*req\.user!\.uid/);
assert.doesNotMatch(roomDelete, /req\.query\.peerId|req\.body\?\.peerId/);

const postDelete = routeBlock("delete", "/api/community/posts/:id", 'app.get("/api/community/influencers"');
assert.match(postDelete, /requireAuth/);
assert.match(postDelete, /store\.posts\[idx\]\.userId\s*!==\s*req\.user!\.uid/);
assert.doesNotMatch(postDelete, /req\.query\.userId|req\.body\?\.userId/);

const groupCreate = routeBlock("post", "/api/groups", 'app.post("/api/groups/:id/join-verified"');
assert.match(groupCreate, /requireAuth/);
assert.match(groupCreate, /creatorId\s*=\s*req\.user!\.uid/);

const groupRead = routeBlock("get", "/api/groups/:id/messages", 'app.post("/api/groups/:id/messages"');
assert.match(groupRead, /resolveOptionalAuth/);
assert.match(groupRead, /group\.visibility\s*===\s*"private"/);
assert.match(groupRead, /isVerifiedGroupMember\(group, auth\.user\.uid\)/);

const groupWrite = routeBlock("post", "/api/groups/:id/messages", '// ---- HTTP + WebSocket Server');
assert.match(groupWrite, /requireAuth/);
assert.match(groupWrite, /isVerifiedGroupMember\(group, req\.user!\.uid\)/);
assert.match(groupWrite, /userId:\s*req\.user!\.uid/);
assert.doesNotMatch(groupWrite, /req\.body\?\.userId/);

const roomRead = routeBlock("get", "/api/rooms/:idOrCode", 'app.post("/api/rooms"');
assert.match(roomRead, /resolveOptionalAuth/);
assert.match(roomRead, /room\.visibility\s*===\s*"private"/);
assert.match(roomRead, /key\s*!==\s*room\.code\.toUpperCase\(\)/);


const publicDirectory = routeBlock("get", "/api/directory", 'app.get("/api/directory/:idOrHandle"');
assert.doesNotMatch(publicDirectory, /dailyXp|dailyLimit/);

const publicProfile = routeBlock("get", "/api/directory/:idOrHandle", '// ---- Verified Admin Moderation & Overview APIs ----');
assert.match(publicProfile, /resolveOptionalAuth\(req\)/);
assert.match(publicProfile, /const isOwner = auth\.user\?\.uid === profile\.id/);
assert.match(publicProfile, /\.\.\.\(isOwner \? \{ dailyXp: snap\.dailyXp, dailyLimit: snap\.dailyLimit \} : \{\}\)/);

const publicInfluencers = routeBlock("get", "/api/community/influencers", '// ---- Public & Private Academic Groups ----');
assert.doesNotMatch(publicInfluencers, /dailyXp|dailyLimit/);
const visitorProfileClient = await readFile(new URL("../src/profile/profileService.ts", import.meta.url), "utf8");
assert.match(visitorProfileClient, /const token = await getFreshIdToken\(\)\.catch\(\(\) => null\)/);
assert.match(visitorProfileClient, /headers\.Authorization = `Bearer \$\{token\}`/);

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
assert.match(directoryUpsert, /requireAuth/);
assert.match(directoryUpsert, /const id = req\.user!\.uid/);
assert.match(directoryUpsert, /PROFILE_ID_MISMATCH/);
assert.doesNotMatch(directoryUpsert, /username\.toLowerCase\(\)\s*===\s*"208sportiv"/);

const postCreate = routeBlock("post", "/api/community/posts", 'app.post("/api/community/posts/:id/view"');
assert.match(postCreate, /requireAuth/);
assert.match(postCreate, /const userId = req\.user!\.uid/);
assert.doesNotMatch(postCreate, /req\.body\?\.userId/);

const mediaUpload = routeBlock("post", "/api/community/media", 'app.post("/api/community/posts"');
assert.match(mediaUpload, /dailyUploadLimit = 20/);
assert.match(mediaUpload, /dailyByteLimit = 100 \* 1024 \* 1024/);
assert.match(mediaUpload, /MEDIA_DAILY_QUOTA_EXCEEDED/);
assert.match(mediaUpload, /store\.mediaUploadUsage\[userId\]/);
const corsMountIndex = source.indexOf('app.use("/api", applyCorsHeaders)');
const mediaParserIndex = source.indexOf('app.use("/api/community/media", requireAuth, express.json({ limit: "36mb" }))');
const defaultParserIndex = source.indexOf('app.use(express.json({ limit: "8mb" }))');
assert.ok(corsMountIndex >= 0 && corsMountIndex < mediaParserIndex, "API CORS must run before the media body parser");
assert.ok(mediaParserIndex < defaultParserIndex, "Media parser must run before the general JSON parser");
assert.match(source, /app\.use\("\/api\/community\/media", requireAuth, express\.json\(\{ limit: "36mb" \}\)\)/);
assert.match(mediaUpload, /const userId = req\.user!\.uid/);
assert.match(source, /function hasExpectedMediaSignature\(buffer: Buffer, mime: string\)/);
assert.match(mediaUpload, /hasExpectedMediaSignature\(buf, mime\)/);

const corsResolver = source.slice(
  source.indexOf("const resolveAllowedCorsOrigin"),
  source.indexOf("const applyCorsHeaders")
);
assert.match(corsResolver, /explicitCorsOrigins\.has\(normalized\)/);
assert.match(corsResolver, /!IS_PROD/);
assert.doesNotMatch(corsResolver, /endsWith\("\.(?:github\.io|pages\.dev|run\.app|onrender\.com)"\)/);

const postLike = routeBlock("post", "/api/community/posts/:id/like", 'app.post("/api/community/posts/:id/comments"');
assert.match(postLike, /requireAuth/);
assert.match(postLike, /const userId = req\.user!\.uid/);
assert.doesNotMatch(postLike, /req\.body\?\.userId/);

const postComment = routeBlock("post", "/api/community/posts/:id/comments", 'app.delete("/api/community/posts/:id"');
assert.match(postComment, /requireAuth/);
assert.match(postComment, /const userId = req\.user!\.uid/);
assert.doesNotMatch(postComment, /req\.body\?\.userId/);

const connectionRead = routeBlock("get", "/api/connections", 'app.post("/api/connections/request"');
assert.match(connectionRead, /requireAuth/);
assert.match(connectionRead, /const peerId = req\.user!\.uid/);
assert.doesNotMatch(connectionRead, /req\.query\.peerId/);

const connectionRequest = routeBlock("post", "/api/connections/request", 'app.post("/api/connections/respond"');
assert.match(connectionRequest, /requireAuth/);
assert.match(connectionRequest, /const fromId = req\.user!\.uid/);
assert.match(connectionRequest, /store\.profiles\[toId\]/);

const connectionRespond = routeBlock("post", "/api/connections/respond", '// ---- Study Rooms & Scheduling ----');
assert.match(connectionRespond, /requireAuth/);
assert.match(connectionRespond, /rec\.toId !== req\.user!\.uid/);

const roomList = routeBlock("get", "/api/rooms", 'app.get("/api/rooms/:idOrCode"');
assert.match(roomList, /resolveOptionalAuth/);
assert.match(roomList, /r\.hostId === viewerId/);
assert.doesNotMatch(roomList, /req\.query\.peerId/);

const postView = routeBlock("post", "/api/community/posts/:id/view", 'app.post("/api/community/posts/:id/like"');
assert.match(postView, /resolveOptionalAuth/);
assert.match(postView, /auth\.user\?\.uid/);
assert.doesNotMatch(postView, /req\.body\?\.viewerId/);

const groupJoin = routeBlock("post", "/api/groups/join", 'app.get("/api/groups/:id/tasks"');
assert.match(groupJoin, /requireAuth/);
assert.match(groupJoin, /const userId = req\.user!\.uid/);
assert.doesNotMatch(groupJoin, /req\.body\?\.userId/);

const groupTasksRead = routeBlock("get", "/api/groups/:id/tasks", 'app.post("/api/groups/:id/tasks"');
assert.match(groupTasksRead, /requireAuth/);
assert.match(groupTasksRead, /isVerifiedGroupMember\(group, uid\)/);

const groupTasksWrite = routeBlock("post", "/api/groups/:id/tasks", 'app.post("/api/groups/:id/tasks/:taskId/progress"');
assert.match(groupTasksWrite, /requireAuth/);
assert.match(groupTasksWrite, /const userId = req\.user!\.uid/);
assert.doesNotMatch(groupTasksWrite, /req\.body\?\.userId/);

const groupTaskProgress = routeBlock("post", "/api/groups/:id/tasks/:taskId/progress", "// ---- Verified individual group competition");
assert.match(groupTaskProgress, /requireAuth/);
assert.match(groupTaskProgress, /const userId = req\.user!\.uid/);
assert.doesNotMatch(groupTaskProgress, /req\.body\?\.userId/);
assert.match(groupTaskProgress, /verifiedProgress:\s*_progress,\s*challenge:\s*_challenge,\s*\.\.\.publicTask/);
assert.match(groupTaskProgress, /correctOptionIndex:\s*_answer,\s*createdBy:\s*_author,\s*attemptsBy:\s*_attempts/);
assert.doesNotMatch(groupTaskProgress, /res\.json\(\{\s*task\s*\}\)/);
assert.doesNotMatch(communityClient, /"\/api\/groups\/join"/);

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
assert.match(institutionListRoute, /req\.headers\.authorization && !fbUser/);
assert.doesNotMatch(institutionListRoute, /req\.query\.memberKey/);

const institutionDetailRoute = institutionsApi.slice(
  institutionsApi.indexOf('app.get("/api/institutions/:idOrSlug"'),
  institutionsApi.indexOf('app.post("/api/institutions/:idOrSlug/join"')
);
assert.match(institutionDetailRoute, /memberName: institutionMembers\.memberName/);
assert.doesNotMatch(institutionDetailRoute, /\.select\(\)\s*\.from\(institutionMembers\)/);
assert.match(institutionDetailRoute, /fbUser\.uid/);
assert.doesNotMatch(institutionDetailRoute, /req\.query\.memberKey/);

const institutionJoinRoute = institutionsApi.slice(
  institutionsApi.indexOf('app.post("/api/institutions/:idOrSlug/join"'),
  institutionsApi.indexOf('app.delete("/api/institutions/:idOrSlug/join"')
);
assert.match(institutionJoinRoute, /if \(!fbUser\)/);
assert.match(institutionJoinRoute, /const memberKey = fbUser\.uid/);
assert.doesNotMatch(institutionJoinRoute, /req\.body\?\.memberKey/);

const institutionLeaveRoute = institutionsApi.slice(
  institutionsApi.indexOf('app.delete("/api/institutions/:idOrSlug/join"'),
  institutionsApi.indexOf('app.get("/api/admin/institutions/status"')
);
assert.match(institutionLeaveRoute, /if \(!fbUser\)/);
assert.match(institutionLeaveRoute, /const memberKey = fbUser\.uid/);
assert.doesNotMatch(institutionLeaveRoute, /req\.query\.memberKey|req\.body\?\.memberKey/);

const universitiesClient = await readFile(new URL("../src/tabs/UniversitiesTab.tsx", import.meta.url), "utf8");
assert.doesNotMatch(universitiesClient, /actor\.memberKey|memberKey:\s*actor\.memberKey/);
assert.match(universitiesClient, /"\/api\/institutions"/);
assert.doesNotMatch(visitorProfileClient, /\/api\/institutions\/.*\/join/);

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
const edgeAi = await readFile(new URL("../supabase/functions/ai-api/index.ts", import.meta.url), "utf8");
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

assert.match(aiResearch, /import \{ requireAuth \} from "\.\/src\/middleware\/auth\.ts"/);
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
assert.match(aiResearch, /import \{ requireAiQuota \} from "\.\/src\/ai-quota\.ts"/);
assert.match(aiQuota, /reserve_ai_request/);
assert.match(aiQuota, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(aiQuota, /rest\/v1\/rpc/);
assert.doesNotMatch(aiQuota, /createPool/);
assert.match(aiQuota, /AI_QUOTA_UNAVAILABLE/);
assert.match(aiQuota, /for \(let attempt = 0; attempt < 3; attempt\+\+\)/);
assert.match(liveVoice, /quotaSettlementPromise/);
assert.match(liveVoice, /liveSessionStarted/);
assert.match(edgeAi, /async function settleQuota/);
assert.match(edgeAi, /Preserve the reservation on settlement outage/);
assert.match(aiQuotaMigration, /trial_consumed_at/);
assert.match(aiQuotaMigration, /length\(trim\(p_feature\)\) < 1/);
assert.match(aiQuotaMigration, /Keep the same per-account lock order as reserve_ai_request/);
assert.match(aiQuotaMigration, /used_units >= 0/);
assert.match(aiQuotaMigration, /for update/i);
assert.match(aiQuotaMigration, /grant execute on function public\.reserve_ai_request.*service_role/i);
for (const feature of ["web_grounding", "research", "analyze", "flashcards", "maps_grounding"]) {
  assert.match(aiResearch, new RegExp('requireAiQuota\\("' + feature + '"\\)'));
}
assert.match(source, /app\.post\("\/api\/sql\/companion", requireAuth, requireAiQuota\("companion"\), async/);
assert.match(liveVoice, /reserveAiRequest\(uid, "live_voice"\)/);
assert.match(liveVoice, /settleAiRequest/);
assert.match(edgeAi, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(edgeAi, /reserve_ai_request/);
assert.match(edgeAi, /settle_ai_request/);
assert.doesNotMatch(edgeAi, /auth\.getUser\(\)/);
assert.doesNotMatch(edgeAi, /return "sb:"/);
assert.match(aiQuotaMigration, /duplicate_request/);

assert.doesNotMatch(source, /process\.env\.API_KEY\s*\|\|\s*process\.env\.VITE_GEMINI_API_KEY/);
assert.match(source, /const altKey = process\.env\.API_KEY/);
assert.match(source, /new WebSocketServer\(\{ noServer: true, maxPayload: 256 \* 1024 \}\)/);
assert.match(websocket, /adminAuth\.verifyIdToken\(token\)/);
assert.match(websocket, /peer\.authenticated = true/);
assert.match(websocket, /peer\.name = cleanStr\(stored\?\.name/);
assert.match(websocket, /peer\.field = cleanStr\(stored\?\.field/);
assert.doesNotMatch(websocket, /peer\.name = cleanStr\(msg\.name/);
assert.doesNotMatch(websocket, /peer\.handle = cleanHandle\(msg\.handle/);
assert.doesNotMatch(websocket, /peer\.field = cleanStr\(msg\.field/);
assert.doesNotMatch(websocket, /peer\.university = cleanStr\(msg\.university/);
assert.doesNotMatch(websocket, /level: cleanStr\(msg\.level/);
assert.match(websocket, /peer\.peerId = uid/);
assert.doesNotMatch(websocket, /msg\.peerId = uid/);
assert.match(websocket, /if \(!room\) return/);
assert.match(websocket, /room\.visibility === "private"/);
assert.match(websocket, /room\.code\.toUpperCase\(\) !== inviteCode/);
assert.match(websocket, /isVerifiedGroupMember\(linkedGroup, peer\.peerId\)/);
assert.match(source, /isVerifiedGroupMember\(linkedGroup, auth\.user\.uid\)/);
assert.match(source, /DIRECT_CALL_INVITE_LIMIT = 5/);
assert.match(source, /call:rate-limited/);
assert.match(websocket, /if \(msg\.type === "call:invite"\)/);
assert.match(websocket, /windowState\.count >= DIRECT_CALL_INVITE_LIMIT/);
assert.match(websocket, /toPeerId === peer\.peerId/);
assert.match(websocket, /store\.connections\.some\(\(connection\)/);
assert.match(websocket, /connection\.status === "accepted"/);
assert.match(websocket, /type: "call:forbidden"/);
assert.match(networkClient, /msg\.type==="call:forbidden"/);
assert.match(networkClient, /msg\.type==="call:rate-limited"/);
assert.match(groupsClient, /joinPrivate=async/);
assert.match(groupsClient, /Net\.apiPost\("\/api\/groups\/join",\{inviteCode:code/);
assert.match(roomsClient, /inviteCode:detail\.room\.visibility==="private"\?resolved:undefined/);
assert.match(websocket, /peer\.rooms\.has\(roomId\)/);
assert.doesNotMatch(websocket, /const nextId = cleanStr\(msg\.peerId/);
