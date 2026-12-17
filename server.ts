import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { registerAiResearchRoutes, generateCompanionReply, mapAiError } from "./ai-research.js";
import { registerResearchRoutes } from "./src/research-api.ts";
import { isConfiguredAdminEmail, registerAccountRoutes, resolveOptionalAuth } from "./src/account-routes.ts";
import { createLiveVoiceWss } from "./live-voice.js";
import { registerInstitutionsRoutes } from "./src/institutions-api.ts";
import { requireAuth, type AuthRequest } from "./src/middleware/auth.ts";
import { adminAuth } from "./src/lib/firebase-admin.ts";
import { isDatabaseConfigured } from "./src/db/index.ts";
import {
  getUserAcademicBundle,
  upsertAcademicProfile,
  getStudentMemory,
  upsertStudentMemory,
  createSqlStudyRoom,
  findOpenSqlRoomByCode,
  listOpenSqlRooms
} from "./src/db/users.ts";
import {
  computeCappedServerXp,
  computeInfluentialVerifiedStatus,
  MAX_DAILY_XP,
  MAX_STORED_VIEWERS_PER_POST
} from "./src/lib/scholarIntegrity.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function resolveServerPort(): number {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--port=")) {
      const n = Number(arg.slice(7));
      if (Number.isFinite(n) && n > 0) return n;
    } else if (arg === "--port" && argv[i + 1]) {
      const n = Number(argv[i + 1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT || 3000);
  if (Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort) {
    return envPort;
  }
  return Number.isFinite(defaultAppPort) && defaultAppPort > 0 ? defaultAppPort : 3000;
}
const PORT = resolveServerPort();
const IS_PROD = process.env.NODE_ENV === "production";
const DATA_DIR = path.resolve(
  process.env.DATA_DIR?.trim() || path.join(__dirname, ".data")
);
const STORE_PATH = path.join(DATA_DIR, "academic-network.json");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

function loadEnvFiles() {
  for (const fname of [".env.local", ".env"]) {
    const fpath = path.join(__dirname, fname);
    if (!fs.existsSync(fpath)) continue;
    try {
      const content = fs.readFileSync(fpath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq <= 0) continue;
        const key = line.slice(0, eq).trim().replace(/^export\s+/, "");
        let val = line.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (key && val && !process.env[key]) {
          process.env[key] = val;
        }
      }
    } catch {}
  }
  if (!process.env.GEMINI_API_KEY) {
    const altKey = process.env.API_KEY || process.env.VITE_GEMINI_API_KEY;
    if (altKey) process.env.GEMINI_API_KEY = altKey;
  }
}
loadEnvFiles();

interface ScholarProfile {
  id: string;
  username: string;
  name: string;
  field: string;
  researchField?: string;
  university: string;
  institutionId?: number | null;
  institutionSlug?: string;
  faculty?: string;
  level: string;
  academicTitle?: string;
  bio: string;
  avatar: string;
  avatarUrl?: string;
  coverUrl?: string;
  verified?: boolean;
  influentialVerified?: boolean;
  isProfessor?: boolean;
  isModerator?: boolean;
  accountType?: "student" | "institution";
  institutionCategory?: string;
  institutionVerified?: boolean;
  banned?: boolean;
  updatedAt: number;
}

interface ConnectionRecord {
  id: string;
  fromId: string;
  fromName: string;
  fromHandle: string;
  fromField: string;
  fromUniversity: string;
  toId: string;
  toName: string;
  toHandle: string;
  toField: string;
  status: "pending" | "accepted" | "declined";
  createdAt: number;
  updatedAt: number;
}

interface StudyRoomRecord {
  id: string;
  code: string;
  title: string;
  field: string;
  description: string;
  hostId: string;
  hostName: string;
  hostHandle: string;
  visibility: "public" | "private";
  scheduledAt: string | null;
  durationMin: number;
  focusDurationMin?: number | null;
  venue?: {
    name: string;
    address?: string;
    uri?: string;
    placeId?: string;
    lat?: number;
    lng?: number;
  } | null;
  linkedItem?: Record<string, unknown> | null;
  createdAt: number;
}

interface RoomChatMessage {
  id: string;
  roomId: string;
  peerId: string;
  name: string;
  handle: string;
  text: string;
  attachment?: Record<string, unknown> | null;
  createdAt: number;
}

interface CommunityPostRecord {
  id: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  authorField: string;
  authorUniversity: string;
  authorAvatar: string;
  kind: "post" | "question" | "research" | "deck" | "transcript" | "experience" | "video" | "moment" | "reel";
  field: string;
  title: string;
  body: string;
  doi?: string;
  videoUrl?: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  views?: number;
  viewers?: string[];
  pinned?: boolean;
  deckPayload?: Record<string, unknown> | null;
  transcriptPayload?: Record<string, unknown> | null;
  likes: string[];
  comments: Array<{
    id: string;
    userId: string;
    authorName: string;
    authorHandle: string;
    body: string;
    mentions?: string[];
    createdAt: number;
  }>;
  createdAt: number;
}

interface AcademicGroupRecord {
  id: string;
  title: string;
  field: string;
  level: string;
  university: string;
  description: string;
  visibility: "public" | "private";
  inviteCode: string;
  creatorId: string;
  creatorName: string;
  members: Array<{ id: string; name: string; handle: string; joinedAt: number }>;
  /** Verified Firebase UID -> pre-existing legacy member ID; never overwrite legacy member records. */
  verifiedMemberLinks?: Record<string, string>;
  membershipLinkRequests?: Array<{ id: string; uid: string; legacyMemberId: string; displayName: string; requestedAt: number }>;
  roomId: string;
  createdAt: number;
  lastAt: number;
}

interface GroupMessageRecord {
  id: string;
  groupId: string;
  userId: string;
  authorName: string;
  authorHandle: string;
  body: string;
  createdAt: number;
}

interface GroupTaskRecord {
  id: string;
  groupId: string;
  title: string;
  subject: string;
  dueAt: string | null;
  createdBy: string;
  creatorName: string;
  completedBy: string[];
  /** Firebase-authenticated completions only; legacy peer IDs are never trusted for competition. */
  verifiedProgress?: Record<string, number>;
  challenge?: {
    question: string;
    options: string[];
    correctOptionIndex: number;
    createdBy: string;
    attemptsBy?: Record<string, number>;
  };
  createdAt: number;
  updatedAt: number;
}

interface NetworkStore {
  profiles: Record<string, ScholarProfile>;
  connections: ConnectionRecord[];
  rooms: StudyRoomRecord[];
  roomMessages: Record<string, RoomChatMessage[]>;
  roomShared: Record<string, Record<string, unknown> | null>;
  posts: CommunityPostRecord[];
  groups: AcademicGroupRecord[];
  groupMessages: Record<string, GroupMessageRecord[]>;
  groupTasks: Record<string, GroupTaskRecord[]>;
  mediaUploadUsage: Record<string, { day: string; count: number; bytes: number }>;
}

function emptyStore(): NetworkStore {
  return {
    profiles: {},
    connections: [],
    rooms: [],
    roomMessages: {},
    roomShared: {},
    posts: [],
    groups: [],
    groupMessages: {},
    groupTasks: {},
    mediaUploadUsage: {}
  };
}

function loadStore(): NetworkStore {
  try {
    if (!fs.existsSync(STORE_PATH)) return emptyStore();
    const raw = JSON.parse(fs.readFileSync(STORE_PATH, "utf8"));
    return { ...emptyStore(), ...(raw && typeof raw === "object" ? raw : {}) };
  } catch {
    return emptyStore();
  }
}

const store: NetworkStore = loadStore();
let saveTimer: NodeJS.Timeout | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = STORE_PATH + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
      fs.renameSync(tmp, STORE_PATH);
    } catch (err) {
      console.error("[store] failed to persist", err);
    }
  }, 150);
}

const cleanStr = (v: unknown, max = 300) =>
  String(v == null ? "" : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, max);

const cleanHandle = (v: unknown) =>
  cleanStr(v, 32)
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_.-]/g, "") || "scholar";

const isVerifiedGroupMember = (group: AcademicGroupRecord, uid: string) =>
  Boolean(uid) && (
    group.members.some((member) => member.id === uid) ||
    Boolean(group.verifiedMemberLinks?.[uid] && group.members.some((member) => member.id === group.verifiedMemberLinks?.[uid]))
  );

const getVerifiedLegacyMemberId = (group: AcademicGroupRecord, uid: string) =>
  group.verifiedMemberLinks?.[uid] || uid;

function genRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    if (i === 3) code += "-";
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return code;
}

interface LivePeer {
  ws: WebSocket;
  authenticated: boolean;
  peerId: string;
  name: string;
  handle: string;
  field: string;
  university: string;
  avatar: string;
  rooms: Map<string, { mic: boolean; cam: boolean; screen: boolean }>;
  alive: boolean;
}

const onlinePeers = new Map<string, Set<LivePeer>>();
const roomMembers = new Map<string, Map<string, LivePeer>>();
// Per-verified-account invitation throttle. This is process-local protection,
// not a distributed rate limiter; production multi-replica enforcement remains separate.
const directCallInviteWindows = new Map<string, { count: number; resetAt: number }>();
const DIRECT_CALL_INVITE_LIMIT = 5;
const DIRECT_CALL_INVITE_WINDOW_MS = 10 * 60 * 1000;

function getRoomParticipants(roomId: string) {
  const map = roomMembers.get(roomId);
  if (!map) return [];
  const list: Array<{
    peerId: string;
    name: string;
    handle: string;
    field: string;
    university: string;
    avatar: string;
    mic: boolean;
    cam: boolean;
    screen: boolean;
  }> = [];
  for (const [peerId, peer] of map.entries()) {
    const media = peer.rooms.get(roomId) || { mic: true, cam: false, screen: false };
    list.push({
      peerId,
      name: peer.name,
      handle: peer.handle,
      field: peer.field,
      university: peer.university,
      avatar: peer.avatar,
      mic: media.mic,
      cam: media.cam,
      screen: media.screen
    });
  }
  return list;
}

function sendWs(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(roomId: string, payload: unknown, exceptPeerId?: string) {
  const map = roomMembers.get(roomId);
  if (!map) return;
  for (const [pid, peer] of map.entries()) {
    if (exceptPeerId && pid === exceptPeerId) continue;
    sendWs(peer.ws, payload);
  }
}

function broadcastOnlinePeers() {
  const peers: Array<{ peerId: string; name: string; handle: string; field: string; avatar: string }> = [];
  for (const [peerId, set] of onlinePeers.entries()) {
    const first = set.values().next().value as LivePeer | undefined;
    if (first) {
      peers.push({
        peerId,
        name: first.name,
        handle: first.handle,
        field: first.field,
        avatar: first.avatar
      });
    }
  }
  const msg = JSON.stringify({ type: "online:peers", peers });
  for (const set of onlinePeers.values()) {
    for (const p of set) {
      if (p.ws.readyState === WebSocket.OPEN) p.ws.send(msg);
    }
  }
}

function leaveRoom(peer: LivePeer, roomId: string) {
  peer.rooms.delete(roomId);
  const map = roomMembers.get(roomId);
  if (!map) return;
  if (map.get(peer.peerId) === peer) {
    map.delete(peer.peerId);
    if (map.size === 0) {
      roomMembers.delete(roomId);
    } else {
      broadcastRoom(roomId, {
        type: "room:peer-left",
        roomId,
        peerId: peer.peerId,
        participants: getRoomParticipants(roomId)
      });
    }
  }
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);

  const explicitCorsOrigins = new Set<string>([
    "https://7salah.github.io",
    ...String(process.env.CORS_ORIGINS || "")
      .split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  ]);

  const resolveAllowedCorsOrigin = (originHeader?: string): string | null => {
    if (!originHeader) return null;
    const normalized = originHeader.trim().replace(/\/+$/, "");
    if (explicitCorsOrigins.has(normalized)) return normalized;
    if (!IS_PROD) {
      try {
        const parsed = new URL(normalized);
        if (
          parsed.protocol === "http:" &&
          (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
        ) {
          return normalized;
        }
      } catch {
        return null;
      }
    }
    return null;
  };

  const applyCorsHeaders = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const allowedOrigin = resolveAllowedCorsOrigin(req.headers.origin);
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Accept, Authorization, X-Admin-Passcode"
      );
      res.setHeader("Access-Control-Max-Age", "86400");
    }
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    if (req.method === "OPTIONS") {
      res.status(allowedOrigin ? 204 : 403).end();
      return;
    }
    next();
  };

  // Apply CORS before body parsing so API errors and preflight responses keep the same policy.
  app.use("/api", applyCorsHeaders);
  // Media data URLs are larger than their decoded files; isolate their larger parser limit.
  app.use("/api/community/media", requireAuth, express.json({ limit: "36mb" }));
  // Keep ordinary JSON endpoints on a much smaller request-body budget.
  app.use(express.json({ limit: "8mb" }));
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  app.use("/uploads", applyCorsHeaders, express.static(UPLOADS_DIR, { maxAge: "7d" }));
  app.use("/7salah-scholar/uploads", applyCorsHeaders, express.static(UPLOADS_DIR, { maxAge: "7d" }));
  app.use(
    "/institution-media",
    applyCorsHeaders,
    express.static(path.join(__dirname, "public", "institution-media"), { maxAge: "1d" })
  );
  app.use(
    "/7salah-scholar/institution-media",
    applyCorsHeaders,
    express.static(path.join(__dirname, "public", "institution-media"), { maxAge: "1d" })
  );
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      dbConfigured: isDatabaseConfigured(),
      onlineCount: onlinePeers.size,
      activeRooms: roomMembers.size,
      totalRooms: store.rooms.length,
      totalPosts: store.posts.length
    });
  });

  app.get("/api/maps/config", (_req, res) => {
    const apiKey = (
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_PLATFORM_API_KEY ||
      process.env.MAPS_API_KEY ||
      ""
    ).trim();
    res.json({
      configured: Boolean(apiKey),
      apiKey,
      attributionId: "gmp_mcp_codeassist_v1_aistudio",
      isDemoKey: true
    });
  });

  registerAiResearchRoutes(app);
  registerResearchRoutes(app);
  registerAccountRoutes(app);
  registerInstitutionsRoutes(app, {
    getProfiles: () => Object.values(store.profiles),
    getGroups: () => store.groups,
    getRooms: () => store.rooms,
    getPosts: () => store.posts
  });

  // ---- Cloud SQL Protected Academic Profile, Track Memory, Voice Companion & Rooms ----
  app.get("/api/sql/me", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || "";
      const displayName = (req.user as any).name || "";
      const bundle = await getUserAcademicBundle(uid, email, displayName);
      res.json(bundle);
    } catch (err) {
      console.error("[sql/me]", err);
      res.status(500).json({ error: "Unable to load academic profile." });
    }
  });

  app.put("/api/sql/profile", requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || "";
      const suppliedId = cleanStr(req.body?.userId || req.body?.id || "", 128);
      if (suppliedId && suppliedId !== uid && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(suppliedId)) {
        res.status(400).json({ error: "Invalid user identifier." });
        return;
      }
      const name = cleanStr(req.body?.name || (req.user as any).name || "Scholar", 80);
      const field = cleanStr(req.body?.field || "", 80);
      const university = cleanStr(req.body?.university || "", 140);
      const institutionIdRaw = Number(req.body?.institutionId);
      const institutionId = Number.isFinite(institutionIdRaw) && institutionIdRaw > 0 ? Math.round(institutionIdRaw) : undefined;
      const faculty = cleanStr(req.body?.faculty || "", 140);
      const academicLevel = cleanStr(req.body?.academicLevel || "", 32);
      const academicTitle = cleanStr(req.body?.academicTitle || req.body?.title || "", 80);
      const bio = cleanStr(req.body?.bio || "", 300);

      const profile = await upsertAcademicProfile(uid, email, {
        name,
        field,
        university,
        institutionId,
        faculty,
        academicLevel,
        academicTitle,
        bio
      });

      if (field || university || institutionId || faculty || academicLevel) {
        await upsertStudentMemory(uid, email, {
          ...(field ? { field } : {}),
          ...(university ? { university } : {}),
          ...(institutionId ? { institutionId } : {}),
          ...(faculty ? { faculty } : {}),
          ...(academicLevel ? { academicLevel } : {})
        }).catch(() => {});
      }

      res.json({ profile });
    } catch (err) {
      console.error("[sql/profile]", err);
      res.status(500).json({ error: "Unable to save academic profile." });
    }
  });

  app.get("/api/sql/memory", requireAuth, async (req: AuthRequest, res) => {
    try {
      const memory = await getStudentMemory(req.user!.uid, req.user!.email || "");
      res.json({ memory });
    } catch (err) {
      console.error("[sql/memory]", err);
      res.status(500).json({ error: "Unable to load academic memory." });
    }
  });

  app.post("/api/sql/companion", requireAuth, async (req: AuthRequest, res) => {
    const lang = cleanStr(req.body?.lang || "ar", 8);
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || "";
      const displayName = (req.user as any).name || "";
      const message = cleanStr(req.body?.message || "", 4000);
      if (!message) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const bundle = await getUserAcademicBundle(uid, email, displayName);
      const clientCtx = req.body?.studentContext && typeof req.body.studentContext === "object"
        ? req.body.studentContext
        : {};

      const mergedField = cleanStr(
        req.body?.field || clientCtx.field || bundle.memory?.field || bundle.profile?.field || "",
        80
      );
      const mergedUniversity = cleanStr(
        clientCtx.university || bundle.memory?.university || bundle.profile?.university || "",
        120
      );

      const aiRes = await generateCompanionReply({
        message,
        lang,
        field: mergedField,
        studentContext: {
          name: bundle.profile?.name || bundle.user?.displayName || displayName,
          academicTitle: bundle.profile?.academicTitle || "",
          field: mergedField,
          university: mergedUniversity,
          lastTopic: bundle.memory?.lastTopic || clientCtx.lastTopic || "",
          memoryNotes: bundle.memory?.memoryNotes || ""
        }
      });

      const memory = await upsertStudentMemory(uid, email, {
        field: mergedField,
        university: mergedUniversity,
        lastTopic: message.slice(0, 140),
        memoryNotes: aiRes.updatedNotes
      });

      res.json({
        reply: aiRes.reply,
        modelUsed: aiRes.modelUsed,
        memory
      });
    } catch (err: any) {
      console.error("[sql/companion]", err);
      const mapped = mapAiError(err, lang);
      res.status(mapped.status >= 400 && mapped.status < 600 ? mapped.status : 500).json({
        error: mapped.message,
        code: mapped.code
      });
    }
  });

  app.get("/api/sql/rooms", async (_req, res) => {
    try {
      const rows = await listOpenSqlRooms();
      res.json({ rooms: rows });
    } catch (err) {
      console.error("[sql/rooms:list]", err);
      res.status(500).json({ error: "Unable to load study rooms." });
    }
  });

  app.get("/api/sql/rooms/:code", async (req, res) => {
    try {
      const auth = await resolveOptionalAuth(req);
      if (auth.invalidToken) {
        res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
        return;
      }
      let raw = cleanStr(req.params.code, 300);
      if (raw.includes("room=")) {
        const m = raw.match(/(?:^|[#&?])(?:room|code)=([^&#\s]+)/i);
        if (m && m[1]) raw = m[1];
      } else if (/^https?:\/\//i.test(raw) || raw.includes("/")) {
        const segs = raw.split("/").filter(Boolean);
        if (segs.length) raw = segs[segs.length - 1];
      }
      const room = await findOpenSqlRoomByCode(raw);
      if (!room) {
        res.status(404).json({ error: "Study room not found." });
        return;
      }
      // A private room's code is an invitation credential, not a substitute for authentication.
      if (room.visibility === "private" && !auth.user) {
        res.status(401).json({ code: "AUTH_REQUIRED", error: "Sign in to access this private study room." });
        return;
      }
      res.json({
        room: {
          id: room.id,
          roomCode: room.roomCode,
          title: room.title,
          field: room.field,
          university: room.university,
          institutionId: room.institutionId,
          description: room.description,
          visibility: room.visibility,
          status: room.status,
          hostName: room.hostName,
          focusDurationMin: room.focusDurationMin,
          durationMin: room.durationMin,
          scheduledAt: room.scheduledAt,
          createdAt: room.createdAt
        }
      });
    } catch (err) {
      console.error("[sql/rooms:get]", err);
      res.status(500).json({ error: "Unable to look up study room." });
    }
  });

  app.post("/api/sql/rooms", requireAuth, async (req: AuthRequest, res) => {
    try {
      const title = cleanStr(req.body?.title, 120);
      if (!title) {
        res.status(400).json({ error: "Room title is required." });
        return;
      }
      const roomCode = cleanStr(req.body?.roomCode || req.body?.code || genRoomCode(), 32).toUpperCase();
      const instIdRaw = Number(req.body?.institutionId);
      const institutionId = Number.isFinite(instIdRaw) && instIdRaw > 0 ? Math.round(instIdRaw) : null;
      const room = await createSqlStudyRoom(req.user!.uid, req.user!.email || "", {
        roomCode,
        title,
        field: cleanStr(req.body?.field || "General", 80),
        university: cleanStr(req.body?.university || "", 140),
        institutionId,
        description: cleanStr(req.body?.description || "", 400),
        visibility: req.body?.visibility === "private" ? "private" : "public",
        hostName: cleanStr(req.body?.hostName || (req.user as any).name || "Scholar", 80),
        focusDurationMin: Number(req.body?.focusDurationMin) || 25,
        durationMin: Number(req.body?.durationMin) || 60,
        scheduledAt: req.body?.scheduledAt ? cleanStr(req.body.scheduledAt, 40) : null
      });
      res.json({ room });
    } catch (err) {
      console.error("[sql/rooms:create]", err);
      res.status(500).json({ error: "Unable to create study room." });
    }
  });

  // ---- Researcher Directory ----
  const buildUserIntegritySnapshot = (profile: Pick<ScholarProfile, "id" | "verified" | "influentialVerified" | "banned">) => {
    const userPosts = store.posts
      .filter((p) => p.userId === profile.id)
      .map((p) => ({
        kind: p.kind,
        createdAt: p.createdAt,
        likesCount: (p.likes || []).length,
        viewsCount: Number(p.views) || 0
      }));
    const userComments: Array<{ createdAt: number }> = [];
    for (const post of store.posts) {
      for (const c of post.comments || []) {
        if (c.userId === profile.id) {
          userComments.push({ createdAt: c.createdAt });
        }
      }
    }
    const userRooms = store.rooms
      .filter((r) => r.hostId === profile.id)
      .map((r) => ({ createdAt: r.createdAt }));

    const xpStats = computeCappedServerXp({
      userId: profile.id,
      posts: userPosts,
      comments: userComments,
      rooms: userRooms
    });
    const isInfluentialVerified = computeInfluentialVerifiedStatus({
      verified: profile.verified,
      banned: profile.banned,
      influentialVerified: profile.influentialVerified,
      score: xpStats.impactScore,
      xp: xpStats.totalXp
    });
    return {
      xp: xpStats.totalXp,
      dailyXp: xpStats.dailyXp,
      dailyLimit: xpStats.dailyLimit,
      impactScore: xpStats.impactScore,
      isInfluentialVerified
    };
  };

  app.get("/api/directory", (req, res) => {
    const q = cleanStr(req.query.q, 80).toLowerCase();
    const field = cleanStr(req.query.field, 80).toLowerCase();
    let list = Object.values(store.profiles).filter((profile) => !profile.banned);
    if (field) {
      list = list.filter((p) => (p.field || "").toLowerCase().includes(field));
    }
    if (q) {
      list = list.filter((p) =>
        [p.name, p.username, p.field, p.university, p.bio].some((x) =>
          (x || "").toLowerCase().includes(q)
        )
      );
    }
    list.sort((a, b) => b.updatedAt - a.updatedAt);
    res.json({
      profiles: list.slice(0, 60).map((p) => {
        const snap = buildUserIntegritySnapshot(p);
        return {
          id: p.id,
          name: p.name,
          username: p.username,
          field: p.field,
          level: p.level,
          university: p.university,
          avatar: p.avatar,
          avatarUrl: p.avatarUrl,
          accountType: p.accountType,
          institutionCategory: p.institutionCategory,
          institutionVerified: p.institutionVerified,
          verified: p.verified,
          isProfessor: p.isProfessor,
          bio: p.bio,
          xp: snap.xp,
          isInfluentialVerified: snap.isInfluentialVerified,
          online: onlinePeers.has(p.id)
        };
      })
    });
  });

  app.get("/api/directory/:idOrHandle", async (req, res) => {
    const rawKey = cleanStr(req.params.idOrHandle, 120);
    const key = rawKey.toLowerCase().replace(/^@+/, "");
    let profile: ScholarProfile | undefined =
      store.profiles[rawKey] ||
      Object.values(store.profiles).find(
        (p) => !p.banned && (p.id.toLowerCase() === key || p.username.toLowerCase() === key)
      );
    if (profile?.banned) profile = undefined;
    if (!profile) {
      const fromPost = store.posts.find(
        (p) =>
          (p.userId.toLowerCase() === key || cleanHandle(p.authorHandle).toLowerCase() === key) &&
          !store.profiles[p.userId]?.banned
      );
      if (fromPost) {
        profile = {
          id: fromPost.userId,
          username: cleanHandle(fromPost.authorHandle || fromPost.userId),
          name: fromPost.authorName || "Researcher",
          field: fromPost.authorField || "",
          university: fromPost.authorUniversity || "",
          level: "",
          bio: "",
          avatar: fromPost.authorAvatar || "🎓",
          updatedAt: fromPost.createdAt
        };
      }
    }
    if (!profile) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    const snap = buildUserIntegritySnapshot(profile);
    const auth = await resolveOptionalAuth(req);
    const isOwner = auth.user?.uid === profile.id;
    res.json({
      profile: {
        id: profile.id,
        name: profile.name,
        username: profile.username,
        field: profile.field,
        level: profile.level,
        university: profile.university,
        avatar: profile.avatar,
        avatarUrl: profile.avatarUrl,
        coverUrl: profile.coverUrl,
        researchField: profile.researchField,
        institutionId: profile.institutionId,
        institutionSlug: profile.institutionSlug,
        faculty: profile.faculty,
        academicTitle: profile.academicTitle,
        bio: profile.bio,
        accountType: profile.accountType,
        institutionCategory: profile.institutionCategory,
        institutionVerified: profile.institutionVerified,
        verified: profile.verified,
        isProfessor: profile.isProfessor,
        xp: snap.xp,
        isInfluentialVerified: snap.isInfluentialVerified,
        online: onlinePeers.has(profile.id),
        ...(isOwner ? { dailyXp: snap.dailyXp, dailyLimit: snap.dailyLimit } : {})
      }
    });
  });

  // ---- Verified Admin Moderation & Overview APIs ----
  const requireVerifiedAdmin = async (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
    await requireAuth(req, res, () => {
      if (!isConfiguredAdminEmail(req.user?.email, req.user?.email_verified)) {
        res.status(403).json({ code: "FORBIDDEN", error: "Admin privileges required." });
        return;
      }
      next();
    });
  };

  const ensureAdminVerifiedInDirectory = (uid?: string | null) => {
    let changed = false;
    if (uid && store.profiles[uid] && !store.profiles[uid].verified) {
      store.profiles[uid].verified = true;
      changed = true;
    }
    const adminByHandle = Object.values(store.profiles).find(
      (p) => p.username.toLowerCase() === "208sportiv"
    );
    if (adminByHandle && !adminByHandle.verified) {
      adminByHandle.verified = true;
      changed = true;
    }
    if (changed) scheduleSave();
  };

  app.get("/api/admin/overview", requireVerifiedAdmin, (req: AuthRequest, res) => {
    ensureAdminVerifiedInDirectory(req.user?.uid);
    const allUsers = Object.values(store.profiles);
    const usersList = allUsers
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 120)
      .map((u) => {
        const snap = buildUserIntegritySnapshot(u);
        return {
          ...u,
          handle: u.username,
          xp: snap.xp,
          isInfluentialVerified: snap.isInfluentialVerified,
          online: onlinePeers.has(u.id)
        };
      });
    const postsList = store.posts
      .slice()
      .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 120)
      .map(({ viewers: _v, ...rest }) => ({
        ...rest,
        views: rest.views || 0,
        pinned: Boolean(rest.pinned)
      }));
    const momentsCount = store.posts.filter((p) => p.kind === "moment").length;
    const verifiedUsersCount = allUsers.filter((u) => u.verified).length;
    const influentialVerifiedUsersCount = usersList.filter((u) => u.isInfluentialVerified).length;
    res.json({
      counts: {
        users: allUsers.length,
        posts: store.posts.length,
        moments: momentsCount,
        rooms: store.rooms.length,
        groups: store.groups.length,
        online: onlinePeers.size
      },
      kpis: {
        totalUsers: allUsers.length,
        verifiedUsers: verifiedUsersCount,
        influentialVerifiedUsers: influentialVerifiedUsersCount,
        totalPosts: store.posts.length,
        totalMoments: momentsCount,
        totalRooms: store.rooms.length,
        dailyXpCap: MAX_DAILY_XP
      },
      users: usersList,
      posts: postsList,
      rooms: store.rooms.slice(0, 40),
      groups: store.groups.slice(0, 40)
    });
  });

  app.patch("/api/admin/posts/:id", requireVerifiedAdmin, (req: AuthRequest, res) => {
    const id = cleanStr(req.params.id, 120);
    const post = store.posts.find((p) => p.id === id);
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    if (typeof req.body?.pinned === "boolean") {
      post.pinned = req.body.pinned;
    }
    scheduleSave();
    const { viewers: _v, ...safePost } = post;
    res.json({ ok: true, post: { ...safePost, views: safePost.views || 0, pinned: Boolean(safePost.pinned) } });
  });

  app.delete("/api/admin/posts/:id", requireVerifiedAdmin, (req: AuthRequest, res) => {
    const id = cleanStr(req.params.id, 120);
    const idx = store.posts.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    store.posts.splice(idx, 1);
    scheduleSave();
    res.json({ ok: true, id });
  });

  app.patch("/api/admin/users/:id", requireVerifiedAdmin, (req: AuthRequest, res) => {
    const id = cleanStr(req.params.id, 120);
    const key = id.toLowerCase().replace(/^@+/, "");
    const target =
      store.profiles[id] ||
      Object.values(store.profiles).find(
        (p) => p.id.toLowerCase() === key || p.username.toLowerCase() === key
      );
    if (!target) {
      res.status(404).json({ error: "User profile not found" });
      return;
    }
    if (typeof req.body?.banned === "boolean") {
      if (req.body.banned && (target.id === req.user?.uid || target.username.toLowerCase() === "208sportiv")) {
        res.status(400).json({ error: "Cannot suspend the administrator account." });
        return;
      }
      target.banned = req.body.banned;
    }
    if (typeof req.body?.verified === "boolean") target.verified = req.body.verified;
    if (req.body?.influentialVerified === null) {
      delete target.influentialVerified;
    } else if (typeof req.body?.influentialVerified === "boolean") {
      target.influentialVerified = req.body.influentialVerified;
      if (req.body.influentialVerified) target.verified = true;
    }
    if (typeof req.body?.isProfessor === "boolean") target.isProfessor = req.body.isProfessor;
    if (typeof req.body?.isModerator === "boolean") target.isModerator = req.body.isModerator;
    if (typeof req.body?.academicTitle === "string") {
      target.academicTitle = cleanStr(req.body.academicTitle, 80);
    }
    target.updatedAt = Date.now();
    store.profiles[target.id] = target;
    scheduleSave();
    const snap = buildUserIntegritySnapshot(target);
    res.json({
      ok: true,
      user: {
        ...target,
        handle: target.username,
        xp: snap.xp,
        dailyXp: snap.dailyXp,
        dailyLimit: snap.dailyLimit,
        isInfluentialVerified: snap.isInfluentialVerified
      }
    });
  });

  const cleanImageRef = (v: unknown): string | undefined => {
    const s = String(v == null ? "" : v).trim();
    if (!s) return undefined;
    if (/^https?:\/\/\S+$/i.test(s) || /^\/[a-zA-Z0-9_./-]+$/.test(s)) {
      return s.slice(0, 600);
    }
    if (/^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(s) && s.length <= 160_000) {
      return s;
    }
    return undefined;
  };

  app.post("/api/directory/upsert", requireAuth, (req: AuthRequest, res) => {
    const id = req.user!.uid;
    const suppliedId = cleanStr(req.body?.id, 100);
    if (suppliedId && suppliedId !== id) {
      res.status(403).json({ code: "PROFILE_ID_MISMATCH", error: "A profile can only be updated by its authenticated owner." });
      return;
    }
    const callerIsAdmin = isConfiguredAdminEmail(req.user!.email, req.user!.email_verified);
    const prev = store.profiles[id];
    const hasAvatarUrl = Object.prototype.hasOwnProperty.call(req.body || {}, "avatarUrl");
    const hasCoverUrl = Object.prototype.hasOwnProperty.call(req.body || {}, "coverUrl");
    const instIdRaw = Number(req.body?.institutionId);
    const username = cleanHandle(req.body?.username || prev?.username || id);
    const isAdminAccount = callerIsAdmin && req.user!.uid === id;
    const next: ScholarProfile = {
      id,
      username,
      name: cleanStr(req.body?.name || req.user!.name || req.user!.email || prev?.name || "Researcher", 80),
      field: cleanStr(req.body?.field ?? prev?.field ?? "", 80),
      researchField: cleanStr(req.body?.researchField ?? prev?.researchField ?? "", 120),
      university: cleanStr(req.body?.university ?? prev?.university ?? "", 140),
      institutionId: Number.isFinite(instIdRaw) && instIdRaw > 0 ? Math.round(instIdRaw) : prev?.institutionId ?? null,
      institutionSlug: cleanStr(req.body?.institutionSlug ?? prev?.institutionSlug ?? "", 100),
      faculty: cleanStr(req.body?.faculty ?? prev?.faculty ?? "", 140),
      level: cleanStr(req.body?.level ?? prev?.level ?? "", 40),
      academicTitle: cleanStr(req.body?.academicTitle ?? prev?.academicTitle ?? "", 80),
      bio: cleanStr(req.body?.bio ?? prev?.bio ?? "", 300),
      avatar: cleanStr(req.body?.avatar ?? prev?.avatar ?? "🎓", 8),
      avatarUrl: hasAvatarUrl ? cleanImageRef(req.body?.avatarUrl) : prev?.avatarUrl,
      coverUrl: hasCoverUrl ? cleanImageRef(req.body?.coverUrl) : prev?.coverUrl,
      verified: isAdminAccount ? true : Boolean(prev?.verified),
      influentialVerified: callerIsAdmin && typeof req.body?.influentialVerified === "boolean"
        ? req.body.influentialVerified
        : prev?.influentialVerified,
      isProfessor: callerIsAdmin ? Boolean(req.body?.isProfessor ?? prev?.isProfessor) : Boolean(prev?.isProfessor),
      isModerator: callerIsAdmin ? Boolean(req.body?.isModerator ?? prev?.isModerator) : Boolean(prev?.isModerator),
      accountType: callerIsAdmin
        ? req.body?.accountType === "institution"
          ? "institution"
          : req.body?.accountType === "student"
            ? "student"
            : prev?.accountType || "student"
        : prev?.accountType || "student",
      institutionCategory: callerIsAdmin
        ? cleanStr(req.body?.institutionCategory ?? prev?.institutionCategory ?? "", 60)
        : prev?.institutionCategory || "",
      institutionVerified: callerIsAdmin
        ? Boolean(req.body?.institutionVerified ?? prev?.institutionVerified)
        : Boolean(prev?.institutionVerified),
      banned: Boolean(prev?.banned),
      updatedAt: Date.now()
    };
    store.profiles[id] = next;
    scheduleSave();
    const snap = buildUserIntegritySnapshot(next);
    res.json({
      profile: {
        ...next,
        xp: snap.xp,
        dailyXp: snap.dailyXp,
        dailyLimit: snap.dailyLimit,
        isInfluentialVerified: snap.isInfluentialVerified
      }
    });
  });

  

  // ---- Peer-to-Peer Academic Connection Requests ----
  app.get("/api/connections", requireAuth, (req: AuthRequest, res) => {
    const peerId = req.user!.uid;
    const mine = store.connections.filter((c) => c.fromId === peerId || c.toId === peerId);
    const incoming = mine.filter((c) => c.toId === peerId && c.status === "pending");
    const outgoing = mine.filter((c) => c.fromId === peerId && c.status === "pending");
    const accepted = mine.filter((c) => c.status === "accepted");
    res.json({ connections: mine, incoming, outgoing, accepted });
  });

  

    app.post("/api/connections/request", requireAuth, (req: AuthRequest, res) => {
    const fromId = req.user!.uid;
    const toId = cleanStr(req.body?.toId, 100);
    if (!toId || fromId === toId) {
      res.status(400).json({ error: "A valid target profile is required." });
      return;
    }
    const target = store.profiles[toId];
    if (!target || target.banned) {
      res.status(404).json({ error: "Target profile not found." });
      return;
    }
    const fromProfile = store.profiles[fromId];
    const existing = store.connections.find(
      (c) =>
        (c.fromId === fromId && c.toId === toId) ||
        (c.fromId === toId && c.toId === fromId)
    );
    if (existing) {
      if (existing.status === "declined" && existing.toId === fromId) {
        existing.fromId = fromId;
        existing.toId = toId;
        existing.fromName = cleanStr(fromProfile?.name || req.user!.name || "Researcher", 80);
        existing.fromHandle = cleanHandle(fromProfile?.username || fromId);
        existing.status = "pending";
        existing.updatedAt = Date.now();
        scheduleSave();
      }
      res.json({ connection: existing });
      return;
    }
    const rec: ConnectionRecord = {
      id: "conn_" + crypto.randomUUID(),
      fromId,
      fromName: cleanStr(fromProfile?.name || req.user!.name || req.user!.email || "Researcher", 80),
      fromHandle: cleanHandle(fromProfile?.username || fromId),
      fromField: cleanStr(fromProfile?.field || "", 80),
      fromUniversity: cleanStr(fromProfile?.university || "", 100),
      toId,
      toName: cleanStr(target.name || "Researcher", 80),
      toHandle: cleanHandle(target.username || toId),
      toField: cleanStr(target.field || "", 80),
      status: "pending",
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    store.connections.unshift(rec);
    scheduleSave();
    const targets = onlinePeers.get(toId);
    if (targets) {
      for (const peer of targets) sendWs(peer.ws, { type: "connection:request", connection: rec });
    }
    res.json({ connection: rec });
  });

  

    app.post("/api/connections/respond", requireAuth, (req: AuthRequest, res) => {
    const id = cleanStr(req.body?.id, 100);
    const action = req.body?.action === "accept" ? "accepted" : req.body?.action === "decline" ? "declined" : null;
    const rec = store.connections.find((c) => c.id === id);
    if (!rec) {
      res.status(404).json({ error: "Connection request not found" });
      return;
    }
    if (!action || rec.toId !== req.user!.uid) {
      res.status(403).json({ error: "Only the recipient can accept or decline this request." });
      return;
    }
    rec.status = action;
    rec.updatedAt = Date.now();
    scheduleSave();
    const targets = onlinePeers.get(rec.fromId);
    if (targets) {
      for (const peer of targets) sendWs(peer.ws, { type: "connection:updated", connection: rec });
    }
    res.json({ connection: rec });
  });

  

    // ---- Study Rooms & Scheduling ----
  app.get("/api/rooms", async (req, res) => {
    const auth = await resolveOptionalAuth(req);
    if (auth.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
      return;
    }
    const field = cleanStr(req.query.field, 80).toLowerCase();
    const viewerId = auth.user?.uid || "";
    let rooms = store.rooms.filter((r) => r.visibility === "public" || Boolean(viewerId && r.hostId === viewerId));
    if (field) rooms = rooms.filter((r) => (r.field || "").toLowerCase().includes(field));
    const enriched = rooms
      .map((r) => ({ ...r, activeParticipants: getRoomParticipants(r.id) }))
      .sort((a, b) => {
        const diff = b.activeParticipants.length - a.activeParticipants.length;
        return diff !== 0 ? diff : b.createdAt - a.createdAt;
      });
    res.json({ rooms: enriched });
  });

  

    app.get("/api/rooms/:idOrCode", async (req, res) => {
    const auth = await resolveOptionalAuth(req);
    if (auth.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
      return;
    }
    let raw = cleanStr(req.params.idOrCode, 300);
    if (raw.includes("room=")) {
      const m = raw.match(/(?:^|[#&?])(?:room|code)=([^&#\s]+)/i);
      if (m && m[1]) raw = m[1];
    } else if (/^https?:\/\//i.test(raw) || raw.includes("/")) {
      const segs = raw.split("/").filter(Boolean);
      if (segs.length) raw = segs[segs.length - 1];
    }
    const key = raw.trim().toUpperCase();
    let room = store.rooms.find(
      (r) => r.id === raw.trim() || r.code.toUpperCase() === key
    );
    if (!room) {
      try {
        const sqlRoom = await findOpenSqlRoomByCode(key);
        if (sqlRoom) {
          room = {
            id: "room_sql_" + sqlRoom.id,
            code: sqlRoom.roomCode,
            title: sqlRoom.title,
            field: sqlRoom.field || "General",
            description: sqlRoom.description || "",
            hostId: "sql_" + sqlRoom.hostUserId,
            hostName: sqlRoom.hostName,
            hostHandle: "scholar",
            visibility: sqlRoom.visibility === "private" ? "private" : "public",
            scheduledAt: sqlRoom.scheduledAt || null,
            durationMin: sqlRoom.durationMin || 60,
            focusDurationMin: sqlRoom.focusDurationMin || 25,
            venue: null,
            linkedItem: null,
            createdAt: sqlRoom.createdAt ? new Date(sqlRoom.createdAt).getTime() : Date.now()
          };
          store.rooms.unshift(room);
          scheduleSave();
        }
      } catch {}
    }
    if (!room) {
      res.status(404).json({ error: "Study room not found" });
      return;
    }
    // Private rooms linked to a private academic group inherit verified group membership.
    // Standalone private rooms continue to require their exact invitation code.
    if (room.visibility === "private") {
      if (!auth.user) {
        res.status(401).json({ code: "AUTH_REQUIRED", error: "Sign in to access this private study room." });
        return;
      }
      const linkedGroup = store.groups.find((group) => group.roomId === room!.id);
      const isLinkedGroupMember = Boolean(linkedGroup && isVerifiedGroupMember(linkedGroup, auth.user.uid));
      if (room.hostId !== auth.user.uid && !isLinkedGroupMember && key !== room.code.toUpperCase()) {
        res.status(403).json({ code: "ROOM_INVITE_REQUIRED", error: "A valid private room or group invitation is required." });
        return;
      }
    }
    res.json({
      room: {
        ...room,
        activeParticipants: getRoomParticipants(room.id)
      },
      sharedMaterial: store.roomShared[room.id] || room.linkedItem || null,
      messages: store.roomMessages[room.id] || []
    });
  });

  app.post("/api/rooms", requireAuth, async (req: AuthRequest, res) => {
    const title = cleanStr(req.body?.title, 120);
    if (!title) {
      res.status(400).json({ error: "Room title is required" });
      return;
    }
    const authenticatedProfile = store.profiles[req.user!.uid];
    const authenticatedName = cleanStr(
      authenticatedProfile?.name || (req.user as any)?.name || req.user!.email || "Scholar",
      80
    );
    const authenticatedHandle = cleanHandle(
      authenticatedProfile?.username || cleanHandle(req.user!.email?.split("@")[0] || req.user!.uid)
    );
    const room: StudyRoomRecord = {
      id: "room_" + crypto.randomUUID(),
      code: genRoomCode(),
      title,
      field: cleanStr(req.body?.field || "General", 80),
      description: cleanStr(req.body?.description || "", 400),
      hostId: req.user!.uid,
      hostName: authenticatedName,
      hostHandle: authenticatedHandle,
      visibility: req.body?.visibility === "private" ? "private" : "public",
      scheduledAt: req.body?.scheduledAt ? cleanStr(req.body.scheduledAt, 40) : null,
      durationMin: Math.min(240, Math.max(15, Number(req.body?.durationMin) || 60)),
      focusDurationMin:
        Number.isFinite(Number(req.body?.focusDurationMin)) && Number(req.body?.focusDurationMin) > 0
          ? Math.min(180, Math.max(0.05, Number(req.body.focusDurationMin)))
          : null,
      venue:
        req.body?.venue && typeof req.body.venue === "object" && cleanStr(req.body.venue.name, 160)
          ? {
              name: cleanStr(req.body.venue.name, 160),
              address: cleanStr(req.body.venue.address || "", 260) || undefined,
              uri: cleanStr(req.body.venue.uri || "", 400) || undefined,
              placeId: cleanStr(req.body.venue.placeId || "", 120) || undefined,
              lat: Number.isFinite(Number(req.body.venue.lat)) ? Number(req.body.venue.lat) : undefined,
              lng: Number.isFinite(Number(req.body.venue.lng)) ? Number(req.body.venue.lng) : undefined
            }
          : null,
      linkedItem:
        req.body?.linkedItem && typeof req.body.linkedItem === "object"
          ? req.body.linkedItem
          : null,
      createdAt: Date.now()
    };
    store.rooms.unshift(room);
    if (store.rooms.length > 150) store.rooms.length = 150;
    if (room.linkedItem) {
      store.roomShared[room.id] = room.linkedItem;
    }
    scheduleSave();

    // If caller carries a verified Firebase Bearer token, mirror the room to Cloud SQL
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.split("Bearer ")[1]);
        const instIdRaw = Number(req.body?.institutionId);
        const institutionId = Number.isFinite(instIdRaw) && instIdRaw > 0 ? Math.round(instIdRaw) : null;
        await createSqlStudyRoom(decoded.uid, decoded.email || "", {
          roomCode: room.code,
          title: room.title,
          field: room.field,
          university: cleanStr(req.body?.university || "", 140),
          institutionId,
          description: room.description,
          visibility: room.visibility,
          hostName: room.hostName,
          focusDurationMin: room.focusDurationMin,
          durationMin: room.durationMin,
          scheduledAt: room.scheduledAt
        });
      } catch {}
    }

    res.json({ room: { ...room, activeParticipants: [] } });
  });

  app.delete("/api/rooms/:id", requireAuth, (req: AuthRequest, res) => {
    const idx = store.rooms.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Room not found" });
      return;
    }
    if (store.rooms[idx].hostId !== req.user!.uid) {
      res.status(403).json({ error: "Only the authenticated room host can close it" });
      return;
    }
    const [removed] = store.rooms.splice(idx, 1);
    delete store.roomMessages[removed.id];
    delete store.roomShared[removed.id];
    scheduleSave();
    broadcastRoom(removed.id, { type: "room:closed", roomId: removed.id });
    res.json({ ok: true });
  });

  // ---- Collaborative Community Feed, Campus Moments Media & Influencers ----
  const isUserBanned = (userId: string) => Boolean(userId && store.profiles[userId]?.banned);

  const sanitizeMomentMediaUrl = (raw: unknown): string | undefined => {
    const s = cleanStr(raw, 500);
    if (!s) return undefined;
    if (/^\/(?:7salah-scholar\/)?uploads\/[a-zA-Z0-9_.-]+$/.test(s)) {
      return s.startsWith("/7salah-scholar/uploads/") ? s.slice("/7salah-scholar".length) : s;
    }
    if (/^https:\/\/\S+$/i.test(s)) return s;
    return undefined;
  };

  function hasExpectedMediaSignature(buffer: Buffer, mime: string): boolean {
    switch (mime) {
      case "image/jpeg":
      case "image/jpg":
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      case "image/png":
        return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      case "image/webp":
        return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
      case "image/gif":
        return buffer.length >= 6 && (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a");
      case "video/mp4":
      case "video/quicktime":
        return buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp";
      case "video/webm":
        return buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
      default:
        return false;
    }
  }

  app.post("/api/community/media", (req: AuthRequest, res) => {
    const userId = req.user!.uid;
    if (isUserBanned(userId)) {
      res.status(403).json({ code: "USER_BANNED", error: "تم تقييد هذا الحساب من رفع الوسائط أو النشر من قِبل الإدارة." });
      return;
    }
    const rawDataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl.trim() : "";
    const match = rawDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif)|video\/(?:mp4|webm|quicktime));base64,([A-Za-z0-9+/=\r\n]+)$/i);
    if (!match) {
      res.status(400).json({ error: "صيغة الملف غير مدعومة. المسموح: JPG / PNG / WEBP / GIF أو فيديو MP4 / WEBM / MOV." });
      return;
    }
    const mime = match[1].toLowerCase();
    const isVideo = mime.startsWith("video/");
    const extMap: Record<string, string> = {
      "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp",
      "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov"
    };
    const ext = extMap[mime];
    if (!ext) {
      res.status(400).json({ error: "Unsupported media extension." });
      return;
    }
    const b64Clean = match[2].replace(/\s+/g, "");
    const buf = Buffer.from(b64Clean, "base64");
    const maxBytes = isVideo ? 25 * 1024 * 1024 : 8 * 1024 * 1024;
    if (!buf.length || buf.length > maxBytes) {
      res.status(413).json({ error: isVideo ? "حجم الفيديو يتجاوز الحد الأقصى المسموح (25 MB)." : "حجم الصورة يتجاوز الحد الأقصى المسموح (8 MB)." });
      return;
    }
    if (!hasExpectedMediaSignature(buf, mime)) {
      res.status(400).json({ error: "محتوى الملف لا يطابق نوع الوسائط المعلن." });
      return;
    }
    const todayUtc = new Date().toISOString().slice(0, 10);
    const previousUsage = store.mediaUploadUsage[userId];
    const dailyUsage = previousUsage?.day === todayUtc
      ? previousUsage
      : { day: todayUtc, count: 0, bytes: 0 };
    const dailyUploadLimit = 20;
    const dailyByteLimit = 100 * 1024 * 1024;
    if (dailyUsage.count >= dailyUploadLimit || dailyUsage.bytes + buf.length > dailyByteLimit) {
      res.status(429).json({
        code: "MEDIA_DAILY_QUOTA_EXCEEDED",
        error: "تم بلوغ الحد اليومي لرفع الوسائط. حاول مجدداً غداً.",
        uploadsRemaining: Math.max(0, dailyUploadLimit - dailyUsage.count),
        bytesRemaining: Math.max(0, dailyByteLimit - dailyUsage.bytes)
      });
      return;
    }
    try {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const filename = `moment_${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      const resolvedRoot = path.resolve(UPLOADS_DIR) + path.sep;
      if (!targetPath.startsWith(resolvedRoot)) {
        res.status(400).json({ error: "Invalid upload path." });
        return;
      }
      fs.writeFileSync(targetPath, buf);
      store.mediaUploadUsage[userId] = {
        day: todayUtc,
        count: dailyUsage.count + 1,
        bytes: dailyUsage.bytes + buf.length
      };
      scheduleSave();
      res.json({ mediaUrl: `/uploads/${filename}`, mediaType: isVideo ? "video" : "image", sizeBytes: buf.length });
    } catch (err) {
      console.error("[community:media]", err);
      res.status(500).json({ error: "تعذر حفظ الملف المرفق على الخادم." });
    }
  });

  

    app.post("/api/community/posts", requireAuth, (req: AuthRequest, res) => {
    const userId = req.user!.uid;
    if (isUserBanned(userId)) {
      res.status(403).json({ code: "USER_BANNED", error: "تم تقييد هذا الحساب من النشر في المجتمع من قِبل الإدارة." });
      return;
    }
    const title = cleanStr(req.body?.title, 180);
    const body = cleanStr(req.body?.body, 4000);
    const mediaUrl = sanitizeMomentMediaUrl(req.body?.mediaUrl);
    if (!title && !body && !mediaUrl) {
      res.status(400).json({ error: "Title, content, or media is required" });
      return;
    }
    const allowedKinds = new Set(["post", "question", "research", "deck", "transcript", "experience", "video", "moment", "reel"]);
    const kind = allowedKinds.has(req.body?.kind) ? req.body.kind : "post";
    const mediaType: "image" | "video" | undefined =
      req.body?.mediaType === "video" || kind === "reel"
        ? "video"
        : mediaUrl
          ? req.body?.mediaType === "image"
            ? "image"
            : /\.(mp4|webm|mov)$/i.test(mediaUrl)
              ? "video"
              : "image"
          : undefined;
    const prof = store.profiles[userId];
    const post: CommunityPostRecord = {
      id: "post_" + crypto.randomUUID(),
      userId,
      authorName: cleanStr(prof?.name || req.user!.name || req.user!.email || "Researcher", 80),
      authorHandle: cleanHandle(prof?.username || userId),
      authorField: cleanStr(prof?.field || "", 80),
      authorUniversity: cleanStr(prof?.university || "", 100),
      authorAvatar: cleanStr(prof?.avatar || "🎓", 8),
      kind,
      field: cleanStr(req.body?.field || prof?.field || "", 80),
      title: title || (body ? body.slice(0, 90) : "لحظة جامعية"),
      body,
      doi: cleanStr(req.body?.doi || "", 160) || undefined,
      videoUrl: cleanStr(req.body?.videoUrl || "", 400) || undefined,
      mediaUrl,
      mediaType,
      views: 0,
      viewers: [],
      pinned: false,
      deckPayload: req.body?.deckPayload && typeof req.body.deckPayload === "object" ? req.body.deckPayload : null,
      transcriptPayload: req.body?.transcriptPayload && typeof req.body.transcriptPayload === "object" ? req.body.transcriptPayload : null,
      likes: [],
      comments: [],
      createdAt: Date.now()
    };
    store.posts.unshift(post);
    if (store.posts.length > 300) store.posts.length = 300;
    scheduleSave();
    const { viewers: _v, ...safePost } = post;
    const authorSnap = prof ? buildUserIntegritySnapshot(prof) : null;
    res.json({ post: {
      ...safePost,
      authorVerified: Boolean(prof?.verified),
      authorAvatarUrl: prof?.avatarUrl,
      authorLevel: prof?.level || "",
      isInfluentialVerified: Boolean(authorSnap?.isInfluentialVerified),
      views: 0,
      pinned: false
    }});
  });

  

    app.post("/api/community/posts/:id/view", async (req, res) => {
    const auth = await resolveOptionalAuth(req);
    if (auth.invalidToken) {
      res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
      return;
    }
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    const viewerId = auth.user?.uid || "";
    const anonymousFingerprint = crypto.createHash("sha256")
      .update(`${req.ip || "anon"}|${req.headers["user-agent"] || ""}`)
      .digest("hex")
      .slice(0, 32);
    const viewerKey = viewerId ? `id:${viewerId}` : `anon:${anonymousFingerprint}`;
    if (!Array.isArray(post.viewers)) post.viewers = [];

    if (viewerId && post.userId === viewerId) {
      res.json({ views: post.views || 0, counted: false, deduplicated: true });
      return;
    }

    const alreadyViewed = post.viewers.includes(viewerKey) || Boolean(viewerId && post.viewers.includes(viewerId));
    if (!alreadyViewed) {
      if (post.viewers.length < MAX_STORED_VIEWERS_PER_POST) post.viewers.push(viewerKey);
      post.views = (post.views || 0) + 1;
      scheduleSave();
      res.json({ views: post.views, counted: true, deduplicated: false });
      return;
    }
    if (!post.views && post.viewers.length) post.views = post.viewers.length;
    res.json({ views: post.views || 0, counted: false, deduplicated: true });
  });

    app.post("/api/community/posts/:id/like", requireAuth, (req: AuthRequest, res) => {
    const post = store.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    const userId = req.user!.uid;
    const idx = post.likes.indexOf(userId);
    if (idx === -1) post.likes.push(userId);
    else post.likes.splice(idx, 1);
    scheduleSave();
    res.json({ likes: post.likes });
  });

  

    app.post("/api/community/posts/:id/comments", requireAuth, (req: AuthRequest, res) => {
    const post = store.posts.find((p) => p.id === req.params.id);
    const userId = req.user!.uid;
    if (isUserBanned(userId)) {
      res.status(403).json({ code: "USER_BANNED", error: "تم تقييد هذا الحساب من التعليق في المجتمع من قِبل الإدارة." });
      return;
    }
    const body = cleanStr(req.body?.body, 1000);
    if (!post || !body) {
      res.status(400).json({ error: "Post or comment body missing" });
      return;
    }
    const rawMentions = Array.isArray(req.body?.mentions) ? req.body.mentions : [];
    const mentions = rawMentions.slice(0, 8).map((m: unknown) => cleanHandle(String(m || ""))).filter(Boolean);
    const prof = store.profiles[userId];
    const comment = {
      id: "cmt_" + crypto.randomUUID(),
      userId,
      authorName: cleanStr(prof?.name || req.user!.name || req.user!.email || "Researcher", 80),
      authorHandle: cleanHandle(prof?.username || userId),
      body,
      ...(mentions.length ? { mentions } : {}),
      createdAt: Date.now()
    };
    post.comments.push(comment);
    scheduleSave();
    res.json({ comment, comments: post.comments });
  });

  

    app.delete("/api/community/posts/:id", requireAuth, (req: AuthRequest, res) => {
    const idx = store.posts.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (store.posts[idx].userId !== req.user!.uid) {
      res.status(403).json({ error: "Only the authenticated post author can delete it" });
      return;
    }
    store.posts.splice(idx, 1);
    scheduleSave();
    res.json({ ok: true });
  });

  app.get("/api/community/influencers", (_req, res) => {
    const statsMap = new Map<
      string,
      {
        id: string;
        name: string;
        username: string;
        university: string;
        field: string;
        avatar: string;
        avatarUrl?: string;
        verified: boolean;
        influentialVerified?: boolean;
        isProfessor: boolean;
        postsCount: number;
        momentsCount: number;
        totalViews: number;
        totalLikes: number;
        totalComments: number;
        hostedRooms: number;
      }
    >();

    const ensureEntry = (id: string, fallback?: Partial<ScholarProfile>) => {
      if (!id || isUserBanned(id)) return null;
      let cur = statsMap.get(id);
      if (!cur) {
        const prof = store.profiles[id];
        if (prof?.banned) return null;
        cur = {
          id,
          name: prof?.name || fallback?.name || "باحث مبادر",
          username: prof?.username || fallback?.username || cleanHandle(id),
          university: prof?.university || fallback?.university || "",
          field: prof?.field || fallback?.field || "",
          avatar: prof?.avatar || fallback?.avatar || "🎓",
          avatarUrl: prof?.avatarUrl,
          verified: Boolean(prof?.verified),
          influentialVerified: prof?.influentialVerified,
          isProfessor: Boolean(prof?.isProfessor),
          postsCount: 0,
          momentsCount: 0,
          totalViews: 0,
          totalLikes: 0,
          totalComments: 0,
          hostedRooms: 0
        };
        statsMap.set(id, cur);
      }
      return cur;
    };

    for (const p of Object.values(store.profiles)) {
      if (!p.banned) ensureEntry(p.id, p);
    }
    for (const post of store.posts) {
      const e = ensureEntry(post.userId, {
        name: post.authorName,
        username: post.authorHandle,
        university: post.authorUniversity,
        field: post.authorField,
        avatar: post.authorAvatar
      });
      if (!e) continue;
      if (post.kind === "moment" || post.kind === "reel") e.momentsCount += 1;
      else e.postsCount += 1;
      e.totalViews += Number(post.views) || 0;
      e.totalLikes += (post.likes || []).length;
      e.totalComments += (post.comments || []).length;
    }
    for (const room of store.rooms) {
      const e = ensureEntry(room.hostId, {
        name: room.hostName,
        username: room.hostHandle,
        field: room.field
      });
      if (e) e.hostedRooms += 1;
    }

    const influencers = Array.from(statsMap.values())
      .map((item) => {
        const prof = store.profiles[item.id];
        const snap = buildUserIntegritySnapshot({
          id: item.id,
          verified: item.verified,
          influentialVerified: prof?.influentialVerified ?? item.influentialVerified,
          banned: Boolean(prof?.banned)
        });
        const score = snap.impactScore;
        const badge = snap.isInfluentialVerified
          ? "الطالب المؤثر الموثّق"
          : item.momentsCount >= 2 || item.hostedRooms >= 2
            ? "صانع أثر جامعي"
            : item.isProfessor
              ? "أستاذ ملهم"
              : "طالب مبادر";
        return {
          ...item,
          xp: snap.xp,
          isInfluentialVerified: snap.isInfluentialVerified,
          score,
          badge
        };
      })
      .filter((x) => x.score > 0 || x.verified || x.isInfluentialVerified)
      .sort((a, b) => b.xp - a.xp || b.score - a.score)
      .slice(0, 12);

    res.json({ influencers });
  });

  // ---- Public & Private Academic Groups ----
  app.get("/api/groups", async (req, res) => {
    const auth = await resolveOptionalAuth(req);
    if (auth.invalidToken) return res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
    const uid = auth.user?.uid || "";
    const field = cleanStr(req.query.field, 80).toLowerCase();
    const q = cleanStr(req.query.q, 80).toLowerCase();
    // Authenticated requests must never use a client-supplied legacy peerId to reveal private groups.
    // Private groups are only discoverable through a verified membership; legacy peer IDs are client-controlled.
    let groups = store.groups.filter(
      (g) => g.visibility === "public" || Boolean(uid && (g.creatorId === uid || isVerifiedGroupMember(g, uid)))
    );
    if (field) groups = groups.filter((g) => (g.field || "").toLowerCase().includes(field));
    if (q) {
      groups = groups.filter((g) =>
        [g.title, g.field, g.university, g.description].some((x) =>
          (x || "").toLowerCase().includes(q)
        )
      );
    }
    groups.sort((a, b) => b.lastAt - a.lastAt);
    const safeGroups = groups.map((group) => {
      const { creatorId: _creatorId, inviteCode: _inviteCode, verifiedMemberLinks: _links, membershipLinkRequests: _requests, ...publicGroup } = group;
      return {
        ...publicGroup,
        isVerifiedCreator: Boolean(uid && group.creatorId === uid),
        isVerifiedMember: Boolean(uid && isVerifiedGroupMember(group, uid)),
        hasPendingMembershipLinkRequest: Boolean(uid && group.membershipLinkRequests?.some((request) => request.uid === uid))
      };
    });
    res.json({ groups: safeGroups });
  });

  app.post("/api/groups", requireAuth, (req: AuthRequest, res) => {
    const title = cleanStr(req.body?.title, 100);
    const creatorId = req.user!.uid;
    const creatorProfile = store.profiles[creatorId];
    const creatorName = cleanStr(creatorProfile?.name || (req.user as any).name || req.user!.email || "Researcher", 80);
    const creatorHandle = cleanHandle(creatorProfile?.username || req.user!.email?.split("@")[0] || creatorId);
    if (!title) {
      res.status(400).json({ error: "Group title is required" });
      return;
    }
    const room: StudyRoomRecord = {
      id: "room_" + crypto.randomUUID(),
      code: genRoomCode(),
      title: title,
      field: cleanStr(req.body?.field || "General", 80),
      description: cleanStr(req.body?.description || "", 300),
      hostId: creatorId,
      hostName: creatorName,
      hostHandle: creatorHandle,
      visibility: req.body?.visibility === "private" ? "private" : "public",
      scheduledAt: null,
      durationMin: 90,
      linkedItem: null,
      createdAt: Date.now()
    };
    store.rooms.unshift(room);
    const group: AcademicGroupRecord = {
      id: "grp_" + crypto.randomUUID(),
      title,
      field: cleanStr(req.body?.field || "", 80),
      level: cleanStr(req.body?.level || "", 24),
      university: cleanStr(req.body?.university || "", 100),
      description: cleanStr(req.body?.description || "", 300),
      visibility: req.body?.visibility === "private" ? "private" : "public",
      inviteCode: genRoomCode(),
      creatorId,
      creatorName,
      members: [{ id: creatorId, name: creatorName, handle: creatorHandle, joinedAt: Date.now() }],
      roomId: room.id,
      createdAt: Date.now(),
      lastAt: Date.now()
    };
    store.groups.unshift(group);
    scheduleSave();
    res.json({ group, room });
  });

  // Verified membership join: preserve legacy member records and add the authenticated Firebase UID as a separate identity.
  app.post("/api/groups/:id/join-verified", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    const inviteCode = cleanStr(req.body?.inviteCode, 20).toUpperCase();
    if (group.visibility === "private" && inviteCode !== group.inviteCode.toUpperCase()) {
      return res.status(403).json({ code: "INVITE_REQUIRED", error: "A valid invite code is required for this private group." });
    }
    const existing = group.members.find((member) => member.id === uid);
    if (!existing) {
      group.members.push({
        id: uid,
        name: cleanStr(req.user!.name || req.user!.email || "Scholar", 80),
        handle: cleanHandle(req.user!.email?.split("@")[0] || "scholar"),
        joinedAt: Date.now()
      });
      group.lastAt = Date.now();
      scheduleSave();
    }
    return res.json({ ok: true, groupId: group.id, alreadyMember: Boolean(existing) });
  });

  // Legacy membership linking is a two-step request/approval process. Only a verified group creator may approve.
  app.post("/api/groups/:id/membership-link/request", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    const legacyMemberId = cleanStr(req.body?.legacyMemberId, 100);
    const legacyMember = group.members.find((member) => member.id === legacyMemberId);
    if (!legacyMember) return res.status(404).json({ code: "LEGACY_MEMBER_NOT_FOUND", error: "The selected legacy membership was not found." });
    if (legacyMemberId === uid || group.verifiedMemberLinks?.[uid] === legacyMemberId) {
      return res.status(409).json({ error: "This account is already linked to that membership." });
    }
    if (group.verifiedMemberLinks?.[uid]) {
      return res.status(409).json({ code: "ACCOUNT_ALREADY_LINKED", error: "This verified account is already linked to a different legacy membership in this group." });
    }
    if (Object.entries(group.verifiedMemberLinks || {}).some(([linkedUid, linkedLegacyId]) => linkedLegacyId === legacyMemberId && linkedUid !== uid)) {
      return res.status(409).json({ code: "MEMBERSHIP_ALREADY_LINKED", error: "This legacy membership is already linked to another verified account." });
    }
    const requests = (group.membershipLinkRequests = group.membershipLinkRequests || []);
    if (requests.some((request) => request.uid === uid)) {
      return res.status(409).json({ code: "LINK_REQUEST_PENDING", error: "A membership link request is already pending for this account." });
    }
    const request = {
      id: "mlink_" + crypto.randomUUID(),
      uid,
      legacyMemberId,
      displayName: cleanStr(req.user!.name || req.user!.email || "Verified scholar", 80),
      requestedAt: Date.now()
    };
    requests.push(request);
    scheduleSave();
    return res.status(201).json({ ok: true, requestId: request.id, status: "pending" });
  });

  app.get("/api/groups/:id/membership-link/requests", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    if (group.creatorId !== uid) return res.status(403).json({ error: "Only the verified group creator can review membership requests." });
    return res.json({
      requests: (group.membershipLinkRequests || []).map((request) => ({
        id: request.id,
        displayName: request.displayName,
        legacyMemberName: group.members.find((member) => member.id === request.legacyMemberId)?.name || "Legacy member",
        requestedAt: request.requestedAt
      }))
    });
  });

  app.post("/api/groups/:id/membership-link/approve", requireAuth, (_req: AuthRequest, res) => {
    // A group creator's approval alone cannot prove that the requester owns a legacy browser-generated ID.
    // Keep legacy records intact and block account transfers until an independent ownership proof exists.
    return res.status(409).json({
      code: "LEGACY_OWNERSHIP_PROOF_REQUIRED",
      error: "Legacy membership transfer is paused until independent ownership verification is available."
    });
  });

  app.post("/api/groups/:id/membership-link/deny", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    if (group.creatorId !== uid) return res.status(403).json({ error: "Only the verified group creator can review membership requests." });
    const requestId = cleanStr(req.body?.requestId, 100);
    const requests = group.membershipLinkRequests || [];
    if (!requests.some((request) => request.id === requestId)) return res.status(404).json({ error: "Membership link request not found." });
    group.membershipLinkRequests = requests.filter((item) => item.id !== requestId);
    scheduleSave();
    return res.json({ ok: true, denied: true });
  });

  app.post("/api/groups/join", requireAuth, (req: AuthRequest, res) => {
    const groupId = cleanStr(req.body?.groupId, 100);
    const inviteCode = cleanStr(req.body?.inviteCode, 20).toUpperCase();
    const userId = req.user!.uid;
    const group = store.groups.find((g) => (groupId && g.id === groupId) || (inviteCode && g.inviteCode.toUpperCase() === inviteCode));
    if (!group) return res.status(404).json({ error: "Group not found" });
    if (group.visibility === "private" && inviteCode !== group.inviteCode.toUpperCase()) {
      return res.status(403).json({ code: "INVITE_REQUIRED", error: "A valid invite code is required for this private group." });
    }
    if (!group.members.some((member) => member.id === userId)) {
      const profile = store.profiles[userId];
      group.members.push({ id: userId, name: cleanStr(profile?.name || (req.user as any).name || req.user!.email || "Scholar", 80), handle: cleanHandle(profile?.username || req.user!.email?.split("@")[0] || userId), joinedAt: Date.now() });
      group.lastAt = Date.now();
      scheduleSave();
    }
    const { inviteCode: _inviteCode, creatorId: _creatorId, verifiedMemberLinks: _links, membershipLinkRequests: _requests, ...safeGroup } = group;
    return res.json({ group: safeGroup });
  });

    app.get("/api/groups/:id/tasks", requireAuth, (req: AuthRequest, res) => {
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    const uid = req.user!.uid;
    if (!isVerifiedGroupMember(group, uid)) return res.status(403).json({ error: "Verified group membership required" });
    const tasks = (store.groupTasks[group.id] || []).map((task) => {
      const { verifiedProgress: _progress, challenge: _challenge, ...publicTask } = task;
      const publicChallenge = task.challenge
        ? (({ correctOptionIndex: _answer, createdBy: _author, attemptsBy: _attempts, ...safe }) => safe)(task.challenge)
        : undefined;
      return {
        ...publicTask,
        ...(publicChallenge ? { challenge: publicChallenge } : {}),
        verifiedCompletedByMe: Boolean(task.verifiedProgress?.[uid]),
        verifiedCompletedCount: Object.keys(task.verifiedProgress || {}).length,
        isTaskCreator: Boolean(task.createdBy === uid || task.createdBy === getVerifiedLegacyMemberId(group, uid)),
        challengeCreatedByMe: Boolean(task.challenge?.createdBy === uid)
      };
    });
    res.json({ tasks });
  });

    app.post("/api/groups/:id/tasks", requireAuth, (req: AuthRequest, res) => {
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    const userId = req.user!.uid;
    if (!isVerifiedGroupMember(group, userId)) return res.status(403).json({ error: "Verified group membership required" });
    const title = cleanStr(req.body?.title, 140);
    if (!title) return res.status(400).json({ error: "Task title is required" });
    const profile = store.profiles[userId];
    const task: GroupTaskRecord = {
      id: "gtask_" + crypto.randomUUID(),
      groupId: group.id,
      title,
      subject: cleanStr(req.body?.subject, 80),
      dueAt: cleanStr(req.body?.dueAt, 40) || null,
      createdBy: userId,
      creatorName: cleanStr(profile?.name || (req.user as any).name || req.user!.email || "Scholar", 80),
      completedBy: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    const tasks = (store.groupTasks[group.id] = store.groupTasks[group.id] || []);
    tasks.unshift(task);
    if (tasks.length > 100) tasks.splice(100);
    group.lastAt = Date.now();
    scheduleSave();
    res.status(201).json({ task });
  });

    app.post("/api/groups/:id/tasks/:taskId/progress", requireAuth, (req: AuthRequest, res) => {
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    const userId = req.user!.uid;
    if (!isVerifiedGroupMember(group, userId)) return res.status(403).json({ error: "Verified group membership required" });
    const task = (store.groupTasks[group.id] || []).find((item) => item.id === req.params.taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const completed = req.body?.completed === true;
    task.completedBy = completed ? Array.from(new Set([...task.completedBy, userId])) : task.completedBy.filter((id) => id !== userId);
    task.updatedAt = Date.now();
    group.lastAt = Date.now();
    scheduleSave();
    // Match the read endpoint's public task contract: never return the private
    // answer key, challenge author internals, attempt counters, or verified UID map.
    const { verifiedProgress: _progress, challenge: _challenge, ...publicTask } = task;
    const publicChallenge = task.challenge
      ? (({ correctOptionIndex: _answer, createdBy: _author, attemptsBy: _attempts, ...safe }) => safe)(task.challenge)
      : undefined;
    return res.json({
      task: {
        ...publicTask,
        ...(publicChallenge ? { challenge: publicChallenge } : {}),
        verifiedCompletedByMe: Boolean(task.verifiedProgress?.[userId]),
        verifiedCompletedCount: Object.keys(task.verifiedProgress || {}).length,
        isTaskCreator: Boolean(task.createdBy === userId || task.createdBy === getVerifiedLegacyMemberId(group, userId)),
        challengeCreatedByMe: Boolean(task.challenge?.createdBy === userId)
      }
    });
  });

    // ---- Verified individual group competition (Firebase UID + peer challenge) ----
  app.post("/api/groups/:id/tasks/:taskId/challenge", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    if (!isVerifiedGroupMember(group, uid)) {
      return res.status(403).json({ code: "ACCOUNT_LINK_REQUIRED", error: "Verified account membership is required." });
    }
    const task = (store.groupTasks[group.id] || []).find((item) => item.id === req.params.taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (task.createdBy !== uid && task.createdBy !== getVerifiedLegacyMemberId(group, uid)) return res.status(403).json({ error: "Only the verified task creator can publish its understanding challenge." });
    if (task.challenge) return res.status(409).json({ error: "A challenge already exists for this task." });
    const question = cleanStr(req.body?.question, 240);
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((item: unknown) => cleanStr(item, 120)).filter(Boolean).slice(0, 4)
      : [];
    const normalizedOptions = options.map((option: string) => option.normalize("NFKC").toLocaleLowerCase());
    const correctOptionIndex = req.body?.correctOptionIndex;
    if (!question || options.length < 2 || options.length > 4 ||
        new Set(normalizedOptions).size !== options.length ||
        !Number.isInteger(correctOptionIndex) || correctOptionIndex < 0 || correctOptionIndex >= options.length) {
      return res.status(400).json({ error: "Provide a question, 2–4 distinct non-empty options, and a valid correct answer." });
    }
    task.challenge = { question, options, correctOptionIndex, createdBy: uid, attemptsBy: {} };
    task.updatedAt = Date.now();
    scheduleSave();
    return res.status(201).json({
      challenge: { question: task.challenge.question, options: task.challenge.options }
    });
  });

  app.post("/api/groups/:id/tasks/:taskId/challenge-answer", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    if (!isVerifiedGroupMember(group, uid)) {
      return res.status(403).json({ code: "ACCOUNT_LINK_REQUIRED", error: "Verified account membership is required." });
    }
    const task = (store.groupTasks[group.id] || []).find((item) => item.id === req.params.taskId);
    if (!task) return res.status(404).json({ error: "Task not found" });
    const challenge = task.challenge;
    if (!challenge) return res.status(404).json({ error: "No understanding challenge is available." });
    if (challenge.createdBy === uid) return res.status(403).json({ error: "You cannot answer your own challenge." });
    const progress = (task.verifiedProgress = task.verifiedProgress || {});
    if (progress[uid]) return res.status(409).json({ code: "ALREADY_REWARDED", error: "This task has already been credited to your account." });
    const attempts = (challenge.attemptsBy = challenge.attemptsBy || {});
    const attemptCount = Number(attempts[uid]) || 0;
    if (attemptCount >= 5) return res.status(429).json({ code: "ATTEMPTS_EXHAUSTED", error: "You have used all attempts for this challenge." });
    attempts[uid] = attemptCount + 1;
    const answerIndex = req.body?.answerIndex;
    const correct = Number.isInteger(answerIndex) && answerIndex === challenge.correctOptionIndex;
    if (correct) progress[uid] = Date.now();
    task.updatedAt = Date.now();
    scheduleSave();
    return res.json({
      correct,
      attemptsRemaining: Math.max(0, 5 - attempts[uid]),
      pointsAwarded: correct ? 10 : 0
    });
  });

  app.get("/api/groups/:id/leaderboard", requireAuth, (req: AuthRequest, res) => {
    const uid = req.user!.uid;
    const group = store.groups.find((item) => item.id === req.params.id);
    if (!group) {
      res.status(404).json({ error: "Group not found" });
      return;
    }
    if (!isVerifiedGroupMember(group, uid)) {
      res.status(403).json({
        code: "ACCOUNT_LINK_REQUIRED",
        error: "This account is not linked to a verified membership in this group."
      });
      return;
    }

    const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const scores = new Map<string, { points: number; completedTasks: number }>();
    for (const task of store.groupTasks[group.id] || []) {
      for (const [memberUid, completedAt] of Object.entries(task.verifiedProgress || {})) {
        if (!Number.isFinite(completedAt) || completedAt < weekStart) continue;
        const member = group.members.find((item) => item.id === getVerifiedLegacyMemberId(group, memberUid));
        if (!member) continue;
        const score = scores.get(memberUid) || { points: 0, completedTasks: 0 };
        score.points += 10;
        score.completedTasks += 1;
        scores.set(memberUid, score);
      }
    }
    const leaderboard = Array.from(scores.entries())
      .map(([memberUid, score]) => {
        const member = group.members.find((item) => item.id === getVerifiedLegacyMemberId(group, memberUid))!;
        return {
          name: member.name,
          handle: member.handle,
          points: score.points,
          completedTasks: score.completedTasks
        };
      })
      .sort((a, b) => b.points - a.points || b.completedTasks - a.completedTasks || a.name.localeCompare(b.name))
      .map((item, index) => ({ rank: index + 1, ...item }));
    res.json({ leaderboard, period: "7d", pointsPerVerifiedTask: 10 });
  });

  app.get("/api/groups/:id/messages", async (req, res) => {
    const group = store.groups.find((g) => g.id === req.params.id);
    if (!group) return res.status(404).json({ error: "Group not found" });
    const auth = await resolveOptionalAuth(req);
    if (auth.invalidToken) return res.status(401).json({ code: "INVALID_TOKEN", error: "Invalid authentication token." });
    if (group.visibility === "private" && !(auth.user && isVerifiedGroupMember(group, auth.user.uid))) {
      return res.status(403).json({ code: "VERIFIED_MEMBERSHIP_REQUIRED", error: "Verified group membership is required to read private group messages." });
    }
    const messages = store.groupMessages[group.id] || [];
    res.json({ messages });
  });

  app.post("/api/groups/:id/messages", requireAuth, (req: AuthRequest, res) => {
    const group = store.groups.find((g) => g.id === req.params.id);
    const body = cleanStr(req.body?.body, 1500);
    if (!group || !body) {
      res.status(400).json({ error: "Group or message body missing" });
      return;
    }
    if (!isVerifiedGroupMember(group, req.user!.uid)) {
      return res.status(403).json({ code: "VERIFIED_MEMBERSHIP_REQUIRED", error: "Verified group membership is required to send messages." });
    }
    const msg: GroupMessageRecord = {
      id: "gmsg_" + crypto.randomUUID(),
      groupId: group.id,
      userId: req.user!.uid,
      authorName: cleanStr(req.user!.name || req.user!.email || "Scholar", 80),
      authorHandle: cleanHandle(req.user!.email?.split("@")[0] || "scholar"),
      body,
      createdAt: Date.now()
    };
    const list = (store.groupMessages[group.id] = store.groupMessages[group.id] || []);
    list.push(msg);
    if (list.length > 200) list.splice(0, list.length - 200);
    group.lastAt = Date.now();
    scheduleSave();
    res.json({ message: msg });
  });

  // ---- HTTP + WebSocket Server ----
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  const liveWss = createLiveVoiceWss();

  server.on("upgrade", (req, socket, head) => {
    try {
      const pathname = new URL(req.url || "/", "http://localhost").pathname;
      if (pathname === "/ws") {
        wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
      } else if (pathname === "/ws-live") {
        liveWss.handleUpgrade(req, socket, head, (ws) => liveWss.emit("connection", ws, req));
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (ws) => {
    const peer: LivePeer = {
      ws,
      authenticated: false,
      peerId: "peer_" + crypto.randomUUID(),
      name: "Scholar",
      handle: "scholar",
      field: "",
      university: "",
      avatar: "🎓",
      rooms: new Map(),
      alive: true
    };

    ws.on("pong", () => {
      peer.alive = true;
    });

    ws.on("message", async (raw) => {
      let msg: Record<string, any>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== "string") return;

      const isInitialHello = !peer.authenticated;
      if (isInitialHello) {
        if (msg.type !== "hello") return;
        const token = cleanStr(msg.token, 6000);
        if (!token) {
          sendWs(ws, { type: "auth:error", error: "Authentication required." });
          ws.close(1008, "Authentication required");
          return;
        }
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          const uid = decoded.uid;
          const stored = store.profiles[uid];
          peer.authenticated = true;
          peer.peerId = uid;
          // Identity and academic profile fields are server-owned. Never copy
          // hello-frame display fields into the peer profile after token verification.
          peer.name = cleanStr(stored?.name || (decoded as any).name || decoded.email || "Scholar", 80);
          peer.handle = cleanHandle(stored?.username || cleanHandle(decoded.email?.split("@")[0] || uid));
          peer.field = cleanStr(stored?.field || "", 80);
          peer.university = cleanStr(stored?.university || "", 100);
          peer.avatar = cleanStr(stored?.avatar || "🎓", 8);
        } catch {
          sendWs(ws, { type: "auth:error", error: "Invalid authentication token." });
          ws.close(1008, "Invalid authentication token");
          return;
        }
      }
      if (!peer.authenticated) return;

      if (msg.type === "hello") {
        if (!isInitialHello) return;
        const nextId = peer.peerId;
        if (nextId && nextId !== peer.peerId) {
          const oldSet = onlinePeers.get(peer.peerId);
          if (oldSet) {
            oldSet.delete(peer);
            if (oldSet.size === 0) onlinePeers.delete(peer.peerId);
          }
          peer.peerId = nextId;
        }
        // Keep authenticated identity/profile values established from the
        // verified token and server-side profile; ignore client-supplied overrides.

        let set = onlinePeers.get(peer.peerId);
        if (!set) {
          set = new Set();
          onlinePeers.set(peer.peerId, set);
        }
        set.add(peer);

        // Keep directory fresh
        store.profiles[peer.peerId] = {
          id: peer.peerId,
          username: peer.handle,
          name: peer.name,
          field: peer.field,
          university: peer.university,
          level: cleanStr(store.profiles[peer.peerId]?.level || "", 24),
          bio: store.profiles[peer.peerId]?.bio || "",
          avatar: peer.avatar,
          avatarUrl: store.profiles[peer.peerId]?.avatarUrl,
          verified: store.profiles[peer.peerId]?.verified,
          updatedAt: Date.now()
        };
        scheduleSave();

        sendWs(ws, { type: "hello:ack", peerId: peer.peerId });
        broadcastOnlinePeers();
        return;
      }

      if (msg.type === "room:join") {
        const roomId = cleanStr(msg.roomId, 100);
        if (!roomId) return;
        let room = store.rooms.find((r) => r.id === roomId || r.code === roomId.toUpperCase());
        if (!room) {
          try {
            const sqlRoom = await findOpenSqlRoomByCode(roomId.toUpperCase());
            if (sqlRoom) {
              room = {
                id: "room_sql_" + sqlRoom.id,
                code: sqlRoom.roomCode,
                title: sqlRoom.title,
                field: sqlRoom.field || "General",
                description: sqlRoom.description || "",
                hostId: "sql_" + sqlRoom.hostUserId,
                hostName: sqlRoom.hostName,
                hostHandle: "scholar",
                visibility: sqlRoom.visibility === "private" ? "private" : "public",
                scheduledAt: null,
                durationMin: 60,
                venue: null,
                linkedItem: null,
                createdAt: Date.now()
              };
            }
          } catch {}
        }
        if (!room) return;
        const inviteCode = cleanStr(msg.inviteCode, 32).toUpperCase();
        const linkedGroup = store.groups.find((group) => group.roomId === room!.id);
        const isLinkedGroupMember = Boolean(linkedGroup && isVerifiedGroupMember(linkedGroup, peer.peerId));
        if (
          room.visibility === "private" &&
          room.hostId !== peer.peerId &&
          !isLinkedGroupMember &&
          room.code.toUpperCase() !== inviteCode
        ) {
          sendWs(ws, { type: "room:error", roomId, error: "Private room or verified group membership required." });
          return;
        }
        const targetRoomId = room.id;

        peer.rooms.set(targetRoomId, {
          mic: msg.mic !== false,
          cam: Boolean(msg.cam),
          screen: Boolean(msg.screen)
        });
        let map = roomMembers.get(targetRoomId);
        if (!map) {
          map = new Map();
          roomMembers.set(targetRoomId, map);
        }
        map.set(peer.peerId, peer);

        const participants = getRoomParticipants(targetRoomId);
        sendWs(ws, {
          type: "room:state",
          roomId: targetRoomId,
          participants,
          messages: store.roomMessages[targetRoomId] || [],
          sharedMaterial: store.roomShared[targetRoomId] || room?.linkedItem || null
        });
        broadcastRoom(
          targetRoomId,
          {
            type: "room:peer-joined",
            roomId: targetRoomId,
            peerId: peer.peerId,
            participants
          },
          peer.peerId
        );
        return;
      }

      if (msg.type === "room:leave") {
        const roomId = cleanStr(msg.roomId, 100);
        if (roomId) leaveRoom(peer, roomId);
        return;
      }

      if (msg.type === "rtc:media") {
        const roomId = cleanStr(msg.roomId, 100);
        if (!roomId || !peer.rooms.has(roomId)) return;
        peer.rooms.set(roomId, {
          mic: Boolean(msg.mic),
          cam: Boolean(msg.cam),
          screen: Boolean(msg.screen)
        });
        broadcastRoom(roomId, {
          type: "room:presence",
          roomId,
          participants: getRoomParticipants(roomId)
        });
        return;
      }

      if (msg.type === "rtc:offer" || msg.type === "rtc:answer" || msg.type === "rtc:ice") {
        const roomId = cleanStr(msg.roomId, 100);
        const toPeerId = cleanStr(msg.toPeerId, 100);
        const map = roomMembers.get(roomId);
        const target = map?.get(toPeerId);
        if (peer.rooms.has(roomId) && target?.rooms.has(roomId)) {
          sendWs(target.ws, {
            type: msg.type,
            roomId,
            fromPeerId: peer.peerId,
            payload: msg.payload
          });
        }
        return;
      }

      if (msg.type === "chat:send") {
        const roomId = cleanStr(msg.roomId, 100);
        const text = cleanStr(msg.text, 1500);
        const msgId = cleanStr(msg.id, 100) || "msg_" + crypto.randomUUID();
        if (!roomId || !peer.rooms.has(roomId) || (!text && !msg.attachment)) return;
        const list = (store.roomMessages[roomId] = store.roomMessages[roomId] || []);
        if (list.some((m) => m.id === msgId)) return;
        const entry: RoomChatMessage = {
          id: msgId,
          roomId,
          peerId: peer.peerId,
          name: peer.name,
          handle: peer.handle,
          text,
          attachment:
            msg.attachment && typeof msg.attachment === "object" ? msg.attachment : null,
          createdAt: Date.now()
        };
        list.push(entry);
        if (list.length > 200) list.splice(0, list.length - 200);
        scheduleSave();
        broadcastRoom(roomId, { type: "chat:message", roomId, message: entry });
        return;
      }

      if (msg.type === "study:sync") {
        const roomId = cleanStr(msg.roomId, 100);
        if (!roomId || !peer.rooms.has(roomId)) return;
        store.roomShared[roomId] =
          msg.item && typeof msg.item === "object" ? msg.item : null;
        scheduleSave();
        broadcastRoom(roomId, {
          type: "study:synced",
          roomId,
          fromPeerId: peer.peerId,
          fromName: peer.name,
          item: store.roomShared[roomId]
        });
        return;
      }

      if (msg.type === "room:timer") {
        const roomId = cleanStr(msg.roomId, 100);
        if (!roomId || !peer.rooms.has(roomId)) return;
        broadcastRoom(
          roomId,
          {
            type: "room:timer",
            roomId,
            fromPeerId: peer.peerId,
            fromName: peer.name,
            timer: msg.timer && typeof msg.timer === "object" ? msg.timer : null
          },
          peer.peerId
        );
        return;
      }

      // Direct 1:1 Skype-style signaling across online peers
      if (
        msg.type === "call:invite" ||
        msg.type === "call:accept" ||
        msg.type === "call:decline" ||
        msg.type === "call:offer" ||
        msg.type === "call:answer" ||
        msg.type === "call:ice" ||
        msg.type === "call:media" ||
        msg.type === "call:bye"
      ) {
        const toPeerId = cleanStr(msg.toPeerId, 100);
        if (!toPeerId || toPeerId === peer.peerId) return;
        const hasAcceptedConnection = store.connections.some((connection) =>
          connection.status === "accepted" &&
          ((connection.fromId === peer.peerId && connection.toId === toPeerId) ||
            (connection.fromId === toPeerId && connection.toId === peer.peerId))
        );
        if (!hasAcceptedConnection) {
          sendWs(ws, {
            type: "call:forbidden",
            callId: msg.callId,
            toPeerId,
            error: "An accepted academic connection is required before starting or continuing a direct call."
          });
          return;
        }
        if (msg.type === "call:invite") {
          const now = Date.now();
          const windowState = directCallInviteWindows.get(peer.peerId);
          if (!windowState || now >= windowState.resetAt) {
            directCallInviteWindows.set(peer.peerId, { count: 1, resetAt: now + DIRECT_CALL_INVITE_WINDOW_MS });
          } else if (windowState.count >= DIRECT_CALL_INVITE_LIMIT) {
            sendWs(ws, { type: "call:rate-limited", retryAfterMs: Math.max(0, windowState.resetAt - now) });
            return;
          } else {
            windowState.count += 1;
          }
        }
        if (directCallInviteWindows.size > 10000) {
          const now = Date.now();
          for (const [uid, state] of directCallInviteWindows) {
            if (now >= state.resetAt) directCallInviteWindows.delete(uid);
          }
        }
        const targets = onlinePeers.get(toPeerId);
        if (!targets || targets.size === 0) {
          if (msg.type === "call:invite" || msg.type === "call:offer") {
            sendWs(ws, {
              type: "call:unavailable",
              callId: msg.callId,
              toPeerId
            });
          }
          return;
        }
        for (const t of targets) {
          sendWs(t.ws, {
            ...msg,
            fromPeerId: peer.peerId,
            fromName: peer.name,
            fromHandle: peer.handle,
            fromAvatar: peer.avatar
          });
        }
      }
    });

    ws.on("close", () => {
      for (const roomId of [...peer.rooms.keys()]) {
        leaveRoom(peer, roomId);
      }
      const set = onlinePeers.get(peer.peerId);
      if (set) {
        set.delete(peer);
        if (set.size === 0) onlinePeers.delete(peer.peerId);
      }
      broadcastOnlinePeers();
    });
  });

  const heartbeat = setInterval(() => {
    for (const set of onlinePeers.values()) {
      for (const peer of set) {
        if (!peer.alive) {
          peer.ws.terminate();
          continue;
        }
        peer.alive = false;
        peer.ws.ping();
      }
    }
  }, 30000);

  wss.on("close", () => clearInterval(heartbeat));
  server.on("close", () => {
    try { liveWss.close(); } catch {}
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  const stripDeployBase = (reqPath: string) => {
    const p = reqPath || "/";
    if (p === "/7salah-scholar") return "/";
    if (p.startsWith("/7salah-scholar/")) return p.slice("/7salah-scholar".length) || "/";
    return p;
  };

  const isViteOrAssetPath = (reqPath: string) => {
    const p = stripDeployBase(reqPath);
    return (
      p === "/api" ||
      p.startsWith("/api/") ||
      p.startsWith("/assets/") ||
      p.startsWith("/uploads/") ||
      p.startsWith("/institution-media/") ||
      p.startsWith("/@") ||
      p.startsWith("/src/") ||
      p.startsWith("/node_modules/") ||
      /\.[a-z0-9]{1,8}$/i.test(p)
    );
  };

  const isReactAppRoute = (reqPath: string) => {
    const clean = stripDeployBase(reqPath).replace(/\/+$/, "") || "/";
    return (
      clean === "/" ||
      clean === "/home" ||
      clean === "/universities" ||
      clean === "/community" ||
      clean === "/research" ||
      clean === "/compare" ||
      clean === "/history" ||
      clean === "/profile" ||
      clean.startsWith("/profile/") ||
      clean === "/premium" ||
      clean === "/admin" ||
      clean === "/terms" ||
      clean === "/privacy" ||
      clean === "/app" ||
      clean === "/platform" ||
      clean === "/legacy-platform.html"
    );
  };

  let viteDevServer: any = null;
  if (!IS_PROD) {
    try {
      const { createServer: createViteServer } = await import("vite");
      viteDevServer = await createViteServer({
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: "mpa"
      });
    } catch {
      viteDevServer = null;
    }
  }

  if (viteDevServer) {
    app.use(async (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path === "/legacy-platform.html" || stripDeployBase(req.path) === "/legacy-platform.html") {
        const prefix = req.path.startsWith("/7salah-scholar") ? "/7salah-scholar" : "";
        res.redirect(302, `${prefix || "/"}`);
        return;
      }
      if (isViteOrAssetPath(req.path) && !isReactAppRoute(req.path)) return next();
      if (isReactAppRoute(req.path)) {
        try {
          const htmlPath = path.join(__dirname, "index.html");
          const rawHtml = fs.readFileSync(htmlPath, "utf8");
          const transformed = await viteDevServer.transformIndexHtml(req.originalUrl, rawHtml);
          res
            .status(200)
            .setHeader("Cache-Control", "no-store, no-cache, must-revalidate")
            .setHeader("Content-Type", "text/html; charset=utf-8")
            .end(transformed);
        } catch (err) {
          next(err);
        }
        return;
      }
      next();
    });
    app.use("/7salah-scholar", express.static(path.join(__dirname, "public")));
    app.use(express.static(path.join(__dirname, "public")));
    app.use(viteDevServer.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    const distAssetsDir = path.resolve(distDir, "assets");
    const distIndex = path.join(distDir, "index.html");
    const gzipCache = new Map<string, Buffer>();

    const serveGzippedAsset = (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const rel = stripDeployBase(String(req.path || "")).replace(/^\/assets\//, "");
      if (!rel || rel.includes("..")) return next();
      const target = path.resolve(distAssetsDir, rel);
      if (!target.startsWith(distAssetsDir + path.sep)) return next();
      const ext = path.extname(target).toLowerCase();
      if (ext !== ".js" && ext !== ".css" && ext !== ".svg" && ext !== ".json") {
        return next();
      }
      const acceptEnc = String(req.headers["accept-encoding"] || "");
      if (!acceptEnc.includes("gzip") || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
        return next();
      }
      try {
        let gz = gzipCache.get(target);
        if (!gz) {
          gz = zlib.gzipSync(fs.readFileSync(target), { level: 6 });
          gzipCache.set(target, gz);
        }
        const mime =
          ext === ".js"
            ? "application/javascript; charset=utf-8"
            : ext === ".css"
              ? "text/css; charset=utf-8"
              : ext === ".svg"
                ? "image/svg+xml; charset=utf-8"
                : "application/json; charset=utf-8";
        res.setHeader("Content-Type", mime);
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        res.status(200).send(gz);
      } catch {
        next();
      }
    };

    app.get("/assets/{*assetPath}", serveGzippedAsset);
    app.get("/7salah-scholar/assets/{*assetPath}", serveGzippedAsset);

    const staticDistOpts = {
      index: false as const,
      setHeaders: (res: express.Response, filePath: string) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    };
    app.use("/7salah-scholar", express.static(distDir, staticDistOpts));
    app.use(express.static(distDir, staticDistOpts));
    app.use(
      express.static(path.join(__dirname, "public"), {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          }
        }
      })
    );
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path === "/legacy-platform.html" || stripDeployBase(req.path) === "/legacy-platform.html") {
        const prefix = req.path.startsWith("/7salah-scholar") ? "/7salah-scholar" : "";
        res.redirect(302, `${prefix || "/"}`);
        return;
      }
      if (isViteOrAssetPath(req.path) && !isReactAppRoute(req.path)) return next();
      if (!fs.existsSync(distIndex)) {
        console.error("[server] Production dist/index.html missing at:", distIndex);
        res.status(500).send("Production build missing. Please run npm run build.");
        return;
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(distIndex);
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`7Salah Scholar server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
