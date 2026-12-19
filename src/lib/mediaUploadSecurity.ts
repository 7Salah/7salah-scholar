import fs from "node:fs";
import path from "node:path";

export interface MediaManifestEntry {
  filename: string;
  ownerUid: string;
  mimeType: string;
  mediaType: "image" | "video";
  sizeBytes: number;
  createdAt: string;
  retentionStatus: "active" | "pending_policy_review";
}

/**
 * Verifies real file header magic bytes match the declared MIME type.
 * Rejects spoofed extensions or arbitrary non-media payloads disguised via data URLs.
 */
export function verifyMediaMagicBytes(buf: Buffer, rawMime: string): boolean {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return false;
  const mime = rawMime.trim().toLowerCase();

  if (mime === "image/jpeg" || mime === "image/jpg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === "image/gif") {
    const header = buf.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (mime === "image/webp") {
    const riff = buf.subarray(0, 4).toString("ascii");
    const webp = buf.subarray(8, 12).toString("ascii");
    return riff === "RIFF" && webp === "WEBP";
  }
  if (mime === "video/mp4" || mime === "video/quicktime") {
    // ISO BMFF containers carry 'ftyp' at byte offset 4..7 (some QuickTime files use 'moov'/'mdat'/'wide').
    const boxType = buf.subarray(4, 8).toString("ascii");
    if (boxType === "ftyp") return true;
    return mime === "video/quicktime" && (boxType === "moov" || boxType === "mdat" || boxType === "wide" || boxType === "skip");
  }
  if (mime === "video/webm") {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

/**
 * Atomically writes JSON to disk via a PID-scoped temp file + fsync + rename.
 * Cleans up the temp file if any step fails so partial JSON is never left behind.
 */
export function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  let fd: number | null = null;
  try {
    const serialized = JSON.stringify(data, null, 2);
    fd = fs.openSync(tmpPath, "w", 0o600);
    fs.writeFileSync(fd, serialized, "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
}

/**
 * Strict manifest reader that throws on malformed JSON so callers never overwrite
 * historical ownership records with an empty array.
 */
export function readMediaManifestStrict(manifestPath: string): MediaManifestEntry[] {
  if (!fs.existsSync(manifestPath)) return [];
  const raw = fs.readFileSync(manifestPath, "utf8").trim();
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Media manifest JSON must be an array.");
  }
  return parsed as MediaManifestEntry[];
}

export function readMediaManifest(manifestPath: string): MediaManifestEntry[] {
  try {
    return readMediaManifestStrict(manifestPath);
  } catch {
    return [];
  }
}

export function appendMediaManifestEntry(manifestPath: string, entry: MediaManifestEntry): void {
  const existing = readMediaManifestStrict(manifestPath);
  existing.push(entry);
  writeJsonAtomic(manifestPath, existing);
}

/**
 * Classifies tracked uploads for an account without deleting any file on disk.
 * Unowned legacy uploads and files referenced by shared posts/other users are ALWAYS preserved.
 */
export function planTrackedMediaCleanup(
  manifestPath: string,
  ownerUid: string,
  referencedBySharedOrOthers: Set<string>
): {
  eligibleForPolicyReview: MediaManifestEntry[];
  preservedShared: MediaManifestEntry[];
  otherUsersCount: number;
} {
  const entries = readMediaManifest(manifestPath);
  const eligibleForPolicyReview: MediaManifestEntry[] = [];
  const preservedShared: MediaManifestEntry[] = [];
  let otherUsersCount = 0;

  for (const item of entries) {
    if (item.ownerUid !== ownerUid) {
      otherUsersCount += 1;
      continue;
    }
    if (referencedBySharedOrOthers.has(item.filename)) {
      preservedShared.push(item);
    } else {
      eligibleForPolicyReview.push(item);
    }
  }

  return { eligibleForPolicyReview, preservedShared, otherUsersCount };
}
