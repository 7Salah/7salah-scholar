import path from "node:path";
import type { MediaManifestEntry } from "./mediaUploadSecurity.ts";

/**
 * Safe, retention-policy-gated account deletion planner for:
 *  - .data/academic-network.json
 *  - .data/uploads/
 *  - Browser localStorage keys
 *
 * IMPORTANT:
 *  By default, this planner NEVER executes destructive deletion of shared
 *  rooms, groups, posts with other users' comments, or unowned uploads.
 *  A product-approved retention policy must explicitly opt in before any
 *  permanent removal of shared content is performed.
 */

export const DELETED_ACCOUNT_PLACEHOLDER_NAME = "Deleted Scholar";
export const DELETED_ACCOUNT_PLACEHOLDER_HANDLE = "deleted_scholar";

export interface DeletionPolicyOptions {
  /** Must stay false until product retention policy is formally approved. */
  allowSharedContentDeletion?: boolean;
  /** Must stay false until owner-tracked upload manifest exists and policy is approved. */
  allowMediaFileDeletion?: boolean;
  /** Execution mode: always defaults to dry-run (zero mutations). */
  dryRun?: boolean;
  /** Optional ownership manifest entries loaded from `.data/media-manifest.json`. */
  manifestEntries?: MediaManifestEntry[];
}

export interface NetworkProfileLike {
  id: string;
  username?: string;
  name?: string;
  avatarUrl?: string;
  coverUrl?: string;
  [key: string]: unknown;
}

export interface NetworkConnectionLike {
  id: string;
  fromId: string;
  toId: string;
  [key: string]: unknown;
}

export interface NetworkPostLike {
  id: string;
  userId: string;
  authorName?: string;
  authorHandle?: string;
  authorAvatar?: string;
  mediaUrl?: string;
  videoUrl?: string;
  likes?: string[];
  viewers?: string[];
  deckPayload?: Record<string, unknown> | null;
  transcriptPayload?: Record<string, unknown> | null;
  comments?: Array<{
    id: string;
    userId: string;
    authorName?: string;
    authorHandle?: string;
    body: string;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
}

export interface NetworkRoomLike {
  id: string;
  hostId: string;
  hostName?: string;
  hostHandle?: string;
  [key: string]: unknown;
}

export interface NetworkGroupLike {
  id: string;
  creatorId: string;
  creatorName?: string;
  members?: Array<{ id: string; name?: string; handle?: string; [key: string]: unknown }>;
  [key: string]: unknown;
}

export interface NetworkMessageLike {
  id: string;
  peerId?: string;
  userId?: string;
  name?: string;
  authorName?: string;
  handle?: string;
  authorHandle?: string;
  [key: string]: unknown;
}

export interface AcademicNetworkStoreLike {
  profiles: Record<string, NetworkProfileLike>;
  connections: NetworkConnectionLike[];
  rooms: NetworkRoomLike[];
  roomMessages: Record<string, NetworkMessageLike[]>;
  roomShared: Record<string, Record<string, unknown> | null>;
  posts: NetworkPostLike[];
  groups: NetworkGroupLike[];
  groupMessages: Record<string, NetworkMessageLike[]>;
}

export interface UploadDeletionCandidate {
  filename: string;
  resolvedPath: string;
  reason:
    | "single_owner_unreferenced"
    | "referenced_by_shared_or_other_user"
    | "legacy_unowned_pending_policy"
    | "owned_by_other_user_in_manifest"
    | "invalid_path";
  action: "preserve" | "delete_eligible_pending_policy";
}

export interface AccountDeletionPlan {
  targetUid: string;
  dryRun: boolean;
  policyLocked: {
    sharedContentDeletionAllowed: boolean;
    mediaDeletionAllowed: boolean;
  };
  actions: {
    deleteProfile: boolean;
    deleteConnectionIds: string[];
    deleteSoloPostIds: string[];
    anonymizeSharedPostIds: string[];
    anonymizeCommentIds: string[];
    removeLikeFromPostIds: string[];
    removeViewerFromPostIds: string[];
    deleteSoloRoomIds: string[];
    preserveSharedRoomIds: string[];
    removeMemberFromGroupIds: string[];
    transferOrPreserveGroupIds: string[];
    anonymizeRoomMessageIds: string[];
    anonymizeGroupMessageIds: string[];
    uploads: UploadDeletionCandidate[];
  };
  nextStorePreview?: AcademicNetworkStoreLike;
}

/**
 * Extracts a safe basename only when a media URL strictly points inside /uploads/.
 * Rejects traversal sequences (.., slashes, backslashes, null bytes) and external URLs.
 */
export function extractLocalUploadFilename(rawUrl: unknown): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  const match = trimmed.match(/^\/(?:7salah-scholar\/)?uploads\/([a-zA-Z0-9_.-]+)$/);
  if (!match) return null;
  const name = match[1];
  if (!name || name === "." || name === ".." || name.includes("..")) return null;
  return name;
}

/**
 * Resolves an upload filename safely inside uploadsDir using a trailing path.sep boundary check.
 */
export function resolveUploadPathSafely(uploadsDir: string, rawUrl: unknown): string | null {
  const filename = extractLocalUploadFilename(rawUrl);
  if (!filename) return null;
  const baseDir = path.resolve(uploadsDir);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

/**
 * Recursively scans arbitrary JSON payloads (roomShared, linkedItem, attachments,
 * deckPayload, transcriptPayload) for any local `/uploads/<filename>` reference.
 * Prevents deleting a media file that is still embedded inside a nested record.
 */
export function collectLocalUploadRefs(
  value: unknown,
  bucket: Set<string>,
  seen = new WeakSet<object>()
): void {
  if (typeof value === "string") {
    const direct = extractLocalUploadFilename(value);
    if (direct) {
      bucket.add(direct);
      return;
    }
    // Also catch embedded /uploads/<filename> URLs inside free text or markdown.
    const matches = value.matchAll(/\/(?:7salah-scholar\/)?uploads\/([a-zA-Z0-9_.-]+)/g);
    for (const m of matches) {
      const name = m[1];
      if (name && name !== "." && name !== ".." && !name.includes("..")) {
        bucket.add(name);
      }
    }
    return;
  }
  if (!value || typeof value !== "object") return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) collectLocalUploadRefs(item, bucket, seen);
    return;
  }
  for (const nested of Object.values(value as Record<string, unknown>)) {
    collectLocalUploadRefs(nested, bucket, seen);
  }
}

/**
 * Collects every browser localStorage key scoped to a user account for clean client sign-out/deletion.
 * Note: Browser storage on other devices cannot be remotely erased by the client.
 */
export function getUserScopedLocalStorageKeys(uid: string): string[] {
  const exact = [
    "7s_prof",
    "7s_peer_id",
    "7s_decks",
    "7s_supa_auth",
    "7salah_pending_email_signin",
    "7s_research_history_v1"
  ];
  if (uid) {
    exact.push(`7s_profile_v2_${uid}`, `7s_saved_posts_v1_${uid}`);
  }
  return Array.from(new Set(exact));
}

/**
 * Builds a non-destructive deletion/anonymization plan for a user in `.data/academic-network.json`
 * and `.data/uploads/`. Never mutates the input store.
 */
export function planNetworkAccountDeletion(
  store: AcademicNetworkStoreLike,
  targetUid: string,
  uploadsDir: string,
  options: DeletionPolicyOptions = {}
): AccountDeletionPlan {
  const dryRun = options.dryRun !== false;
  const allowSharedContentDeletion = options.allowSharedContentDeletion === true;
  const allowMediaFileDeletion = options.allowMediaFileDeletion === true;

  if (!targetUid || typeof targetUid !== "string") {
    throw new Error("A valid targetUid is required to plan account deletion.");
  }

  const targetProfile = store.profiles[targetUid];
  const candidateFilenames = new Set<string>();
  const sharedOrOtherFilenames = new Set<string>();

  const registerIfLocal = (bucket: Set<string>, rawUrl: unknown) => {
    const fname = extractLocalUploadFilename(rawUrl);
    if (fname) bucket.add(fname);
  };

  const manifestByFilename = new Map<string, MediaManifestEntry>();
  const hasManifest = Array.isArray(options.manifestEntries);
  if (hasManifest) {
    for (const entry of options.manifestEntries!) {
      if (entry && typeof entry.filename === "string") {
        manifestByFilename.set(entry.filename, entry);
        if (entry.ownerUid === targetUid) {
          candidateFilenames.add(entry.filename);
        }
      }
    }
  }

  // Track other users' media references so we NEVER delete a file still referenced elsewhere
  for (const [pid, prof] of Object.entries(store.profiles)) {
    if (pid === targetUid) {
      registerIfLocal(candidateFilenames, prof.avatarUrl);
      registerIfLocal(candidateFilenames, prof.coverUrl);
    } else {
      registerIfLocal(sharedOrOtherFilenames, prof.avatarUrl);
      registerIfLocal(sharedOrOtherFilenames, prof.coverUrl);
    }
  }

  // Any file referenced inside roomShared materials or room linkedItem is shared material — always protect.
  for (const sharedVal of Object.values(store.roomShared || {})) {
    collectLocalUploadRefs(sharedVal, sharedOrOtherFilenames);
  }
  for (const room of store.rooms) {
    collectLocalUploadRefs(room.linkedItem, sharedOrOtherFilenames);
  }
  for (const msgs of Object.values(store.roomMessages || {})) {
    for (const m of msgs) {
      collectLocalUploadRefs(m.attachment, sharedOrOtherFilenames);
      if ((m.peerId || m.userId) !== targetUid) {
        collectLocalUploadRefs(m.text, sharedOrOtherFilenames);
      }
    }
  }
  for (const msgs of Object.values(store.groupMessages || {})) {
    for (const m of msgs) {
      collectLocalUploadRefs(m.body, sharedOrOtherFilenames);
    }
  }

  const deleteSoloPostIds: string[] = [];
  const anonymizeSharedPostIds: string[] = [];
  const anonymizeCommentIds: string[] = [];
  const removeLikeFromPostIds: string[] = [];
  const removeViewerFromPostIds: string[] = [];
  const viewerKey = `id:${targetUid}`;

  for (const post of store.posts) {
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const hasOtherUserComments = comments.some((c) => c.userId !== targetUid);

    if (post.userId === targetUid) {
      if (hasOtherUserComments || !allowSharedContentDeletion) {
        // Shared thread or retention policy not yet approved: preserve & anonymize author
        anonymizeSharedPostIds.push(post.id);
        registerIfLocal(candidateFilenames, post.mediaUrl);
        registerIfLocal(candidateFilenames, post.videoUrl);
        registerIfLocal(candidateFilenames, post.authorAvatar);
        collectLocalUploadRefs(post.deckPayload, sharedOrOtherFilenames);
        collectLocalUploadRefs(post.transcriptPayload, sharedOrOtherFilenames);
        registerIfLocal(sharedOrOtherFilenames, post.mediaUrl);
        registerIfLocal(sharedOrOtherFilenames, post.videoUrl);
        registerIfLocal(sharedOrOtherFilenames, post.authorAvatar);
      } else {
        deleteSoloPostIds.push(post.id);
        registerIfLocal(candidateFilenames, post.mediaUrl);
        registerIfLocal(candidateFilenames, post.videoUrl);
        registerIfLocal(candidateFilenames, post.authorAvatar);
        collectLocalUploadRefs(post.deckPayload, candidateFilenames);
        collectLocalUploadRefs(post.transcriptPayload, candidateFilenames);
      }
    } else {
      registerIfLocal(sharedOrOtherFilenames, post.mediaUrl);
      registerIfLocal(sharedOrOtherFilenames, post.videoUrl);
      registerIfLocal(sharedOrOtherFilenames, post.authorAvatar);
      collectLocalUploadRefs(post.deckPayload, sharedOrOtherFilenames);
      collectLocalUploadRefs(post.transcriptPayload, sharedOrOtherFilenames);
    }

    for (const c of comments) {
      if (c.userId === targetUid) {
        anonymizeCommentIds.push(c.id);
      } else {
        collectLocalUploadRefs(c.body, sharedOrOtherFilenames);
      }
    }

    if (Array.isArray(post.likes) && post.likes.includes(targetUid)) {
      removeLikeFromPostIds.push(post.id);
    }
    if (
      Array.isArray(post.viewers) &&
      (post.viewers.includes(targetUid) || post.viewers.includes(viewerKey))
    ) {
      removeViewerFromPostIds.push(post.id);
    }
  }

  const deleteConnectionIds = store.connections
    .filter((c) => c.fromId === targetUid || c.toId === targetUid)
    .map((c) => c.id);

  const deleteSoloRoomIds: string[] = [];
  const preserveSharedRoomIds: string[] = [];
  const anonymizeRoomMessageIds: string[] = [];

  for (const room of store.rooms) {
    const msgs = store.roomMessages[room.id] || [];
    const hasOtherParticipants = msgs.some((m) => (m.peerId || m.userId) !== targetUid);
    const hasSharedMaterial = Boolean(store.roomShared[room.id]);

    if (room.hostId === targetUid) {
      if (!hasOtherParticipants && !hasSharedMaterial && allowSharedContentDeletion) {
        deleteSoloRoomIds.push(room.id);
      } else {
        preserveSharedRoomIds.push(room.id);
      }
    }

    for (const m of msgs) {
      if ((m.peerId || m.userId) === targetUid) {
        anonymizeRoomMessageIds.push(m.id);
      }
    }
  }

  const removeMemberFromGroupIds: string[] = [];
  const transferOrPreserveGroupIds: string[] = [];
  const anonymizeGroupMessageIds: string[] = [];

  for (const grp of store.groups) {
    const members = Array.isArray(grp.members) ? grp.members : [];
    const hasTargetMember = members.some((m) => m.id === targetUid);
    const hasOtherMembers = members.some((m) => m.id !== targetUid);
    const grpMsgs = store.groupMessages[grp.id] || [];
    const hasOtherMessages = grpMsgs.some((m) => (m.userId || m.peerId) !== targetUid);

    if (hasTargetMember) {
      removeMemberFromGroupIds.push(grp.id);
    }
    if (grp.creatorId === targetUid && (hasOtherMembers || hasOtherMessages || !allowSharedContentDeletion)) {
      transferOrPreserveGroupIds.push(grp.id);
    }
    for (const m of grpMsgs) {
      if ((m.userId || m.peerId) === targetUid) {
        anonymizeGroupMessageIds.push(m.id);
      }
    }
  }

  const uploads: UploadDeletionCandidate[] = [];
  for (const filename of candidateFilenames) {
    const resolvedPath = resolveUploadPathSafely(uploadsDir, `/uploads/${filename}`);
    if (!resolvedPath) {
      uploads.push({
        filename,
        resolvedPath: "",
        reason: "invalid_path",
        action: "preserve"
      });
      continue;
    }
    if (sharedOrOtherFilenames.has(filename)) {
      uploads.push({
        filename,
        resolvedPath,
        reason: "referenced_by_shared_or_other_user",
        action: "preserve"
      });
      continue;
    }
    if (hasManifest) {
      const manifestEntry = manifestByFilename.get(filename);
      if (!manifestEntry) {
        uploads.push({
          filename,
          resolvedPath,
          reason: "legacy_unowned_pending_policy",
          action: "preserve"
        });
        continue;
      }
      if (manifestEntry.ownerUid !== targetUid) {
        uploads.push({
          filename,
          resolvedPath,
          reason: "owned_by_other_user_in_manifest",
          action: "preserve"
        });
        continue;
      }
    }
    uploads.push({
      filename,
      resolvedPath,
      reason: "single_owner_unreferenced",
      action: allowMediaFileDeletion ? "delete_eligible_pending_policy" : "preserve"
    });
  }

  // Produce a pure transformed copy (preview only; caller writes only after policy approval)
  const nextProfiles: Record<string, NetworkProfileLike> = {};
  for (const [pid, prof] of Object.entries(store.profiles)) {
    if (pid !== targetUid) nextProfiles[pid] = { ...prof };
  }

  const soloPostSet = new Set(deleteSoloPostIds);
  const anonPostSet = new Set(anonymizeSharedPostIds);
  const soloRoomSet = new Set(deleteSoloRoomIds);
  const preserveRoomSet = new Set(preserveSharedRoomIds);
  const transferGroupSet = new Set(transferOrPreserveGroupIds);

  const nextPosts = store.posts
    .filter((p) => !soloPostSet.has(p.id))
    .map((p) => {
      const nextLikes = Array.isArray(p.likes) ? p.likes.filter((id) => id !== targetUid) : p.likes;
      const nextViewers = Array.isArray(p.viewers)
        ? p.viewers.filter((v) => v !== targetUid && v !== viewerKey)
        : p.viewers;
      const nextComments = Array.isArray(p.comments)
        ? p.comments.map((c) =>
            c.userId === targetUid
              ? {
                  ...c,
                  userId: "deleted",
                  authorName: DELETED_ACCOUNT_PLACEHOLDER_NAME,
                  authorHandle: DELETED_ACCOUNT_PLACEHOLDER_HANDLE
                }
              : { ...c }
          )
        : p.comments;

      if (anonPostSet.has(p.id)) {
        return {
          ...p,
          userId: "deleted",
          authorName: DELETED_ACCOUNT_PLACEHOLDER_NAME,
          authorHandle: DELETED_ACCOUNT_PLACEHOLDER_HANDLE,
          authorAvatar: "",
          likes: nextLikes,
          ...(nextViewers !== undefined ? { viewers: nextViewers } : {}),
          comments: nextComments
        };
      }
      return {
        ...p,
        likes: nextLikes,
        ...(nextViewers !== undefined ? { viewers: nextViewers } : {}),
        comments: nextComments
      };
    });

  const nextRooms = store.rooms
    .filter((r) => !soloRoomSet.has(r.id))
    .map((r) =>
      preserveRoomSet.has(r.id)
        ? {
            ...r,
            hostId: "deleted",
            hostName: DELETED_ACCOUNT_PLACEHOLDER_NAME,
            hostHandle: DELETED_ACCOUNT_PLACEHOLDER_HANDLE
          }
        : { ...r }
    );

  const nextRoomMessages: Record<string, NetworkMessageLike[]> = {};
  for (const [roomId, msgs] of Object.entries(store.roomMessages)) {
    if (soloRoomSet.has(roomId)) continue;
    nextRoomMessages[roomId] = msgs.map((m) =>
      (m.peerId || m.userId) === targetUid
        ? {
            ...m,
            ...(m.peerId !== undefined ? { peerId: "deleted" } : {}),
            ...(m.userId !== undefined ? { userId: "deleted" } : {}),
            ...(m.name !== undefined ? { name: DELETED_ACCOUNT_PLACEHOLDER_NAME } : {}),
            ...(m.handle !== undefined ? { handle: DELETED_ACCOUNT_PLACEHOLDER_HANDLE } : {})
          }
        : { ...m }
    );
  }

  const nextGroups = store.groups.map((g) => ({
    ...g,
    ...(transferGroupSet.has(g.id)
      ? { creatorId: "deleted", creatorName: DELETED_ACCOUNT_PLACEHOLDER_NAME }
      : {}),
    members: Array.isArray(g.members) ? g.members.filter((m) => m.id !== targetUid) : g.members
  }));

  const nextGroupMessages: Record<string, NetworkMessageLike[]> = {};
  for (const [gid, msgs] of Object.entries(store.groupMessages)) {
    nextGroupMessages[gid] = msgs.map((m) =>
      (m.userId || m.peerId) === targetUid
        ? {
            ...m,
            userId: "deleted",
            authorName: DELETED_ACCOUNT_PLACEHOLDER_NAME,
            authorHandle: DELETED_ACCOUNT_PLACEHOLDER_HANDLE
          }
        : { ...m }
    );
  }

  return {
    targetUid,
    dryRun,
    policyLocked: {
      sharedContentDeletionAllowed: allowSharedContentDeletion,
      mediaDeletionAllowed: allowMediaFileDeletion
    },
    actions: {
      deleteProfile: Boolean(targetProfile),
      deleteConnectionIds,
      deleteSoloPostIds,
      anonymizeSharedPostIds,
      anonymizeCommentIds,
      removeLikeFromPostIds,
      removeViewerFromPostIds,
      deleteSoloRoomIds,
      preserveSharedRoomIds,
      removeMemberFromGroupIds,
      transferOrPreserveGroupIds,
      anonymizeRoomMessageIds,
      anonymizeGroupMessageIds,
      uploads
    },
    nextStorePreview: {
      profiles: nextProfiles,
      connections: store.connections.filter((c) => c.fromId !== targetUid && c.toId !== targetUid),
      rooms: nextRooms,
      roomMessages: nextRoomMessages,
      roomShared: { ...store.roomShared },
      posts: nextPosts,
      groups: nextGroups,
      groupMessages: nextGroupMessages
    }
  };
}
