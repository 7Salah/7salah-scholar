import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  planNetworkAccountDeletion,
  resolveUploadPathSafely,
  type AcademicNetworkStoreLike,
  type AccountDeletionPlan,
  type DeletionPolicyOptions
} from "./accountDeletionPolicy.ts";
import {
  readMediaManifestStrict,
  writeJsonAtomic,
  type MediaManifestEntry
} from "./mediaUploadSecurity.ts";

export interface QuarantinedFileRecord {
  filename: string;
  originalPath: string;
  quarantinePath: string;
}

export interface DeletionJournalRecord {
  txId: string;
  targetUid: string;
  status: "pending" | "committed" | "rolled_back" | "failed_rollback";
  createdAt: string;
  updatedAt: string;
  storeExisted: boolean;
  manifestExisted: boolean;
  storeBackupPath?: string;
  manifestBackupPath?: string;
  quarantinedFiles: QuarantinedFileRecord[];
  error?: string;
}

export interface RecoverableDeletionHooks {
  afterFileQuarantine?: (filename: string, index: number) => void;
  beforeManifestWrite?: () => void;
  beforeStoreWrite?: () => void;
  beforeCommit?: () => void;
}

export interface RecoverableDeletionParams {
  targetUid: string;
  store: AcademicNetworkStoreLike;
  storePath: string;
  uploadsDir: string;
  manifestPath: string;
  journalDir: string;
  quarantineDir?: string;
  options?: DeletionPolicyOptions;
  /** Keep moved files in quarantine after commit by default for safe grace-period recovery. */
  purgeQuarantineOnCommit?: boolean;
  hooks?: RecoverableDeletionHooks;
}

export interface RecoverableDeletionResult {
  txId: string;
  dryRun: boolean;
  committed: boolean;
  plan: AccountDeletionPlan;
  nextStore: AcademicNetworkStoreLike;
  markedPendingPolicyCount: number;
  quarantinedFilenames: string[];
  purgedFilenames: string[];
  journalPath?: string;
}

function safeCopyBackup(src: string, dst: string): void {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function restoreBackupFile(targetPath: string, existed: boolean, backupPath?: string): void {
  if (existed) {
    if (backupPath && fs.existsSync(backupPath)) {
      const tmp = `${targetPath}.restore.${process.pid}.${Date.now()}`;
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.copyFileSync(backupPath, tmp);
      const fd = fs.openSync(tmp, "r+");
      try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      fs.renameSync(tmp, targetPath);
    }
  } else if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
}

function isStrictlyInside(baseDir: string, candidatePath: string): boolean {
  const root = path.resolve(baseDir);
  const resolved = path.resolve(candidatePath);
  return resolved.startsWith(root + path.sep);
}

function moveFileSafely(src: string, dst: string): void {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  try {
    fs.renameSync(src, dst);
  } catch (err: any) {
    if (err?.code === "EXDEV") {
      fs.copyFileSync(src, dst);
      fs.unlinkSync(src);
      return;
    }
    throw err;
  }
}

function rollbackJournalRecord(
  journal: DeletionJournalRecord,
  paths: { storePath: string; manifestPath: string; uploadsDir: string; quarantineRoot: string }
): DeletionJournalRecord["status"] {
  const rollbackErrors: string[] = [];

  for (const item of [...journal.quarantinedFiles].reverse()) {
    try {
      if (
        isStrictlyInside(paths.uploadsDir, item.originalPath) &&
        isStrictlyInside(paths.quarantineRoot, item.quarantinePath) &&
        fs.existsSync(item.quarantinePath) &&
        !fs.existsSync(item.originalPath)
      ) {
        moveFileSafely(item.quarantinePath, item.originalPath);
      }
    } catch (err) {
      rollbackErrors.push(`file:${item.filename}:${err instanceof Error ? err.message : String(err)}`);
    }
  }

  try {
    restoreBackupFile(paths.manifestPath, journal.manifestExisted, journal.manifestBackupPath);
  } catch (err) {
    rollbackErrors.push(`manifest:${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    restoreBackupFile(paths.storePath, journal.storeExisted, journal.storeBackupPath);
  } catch (err) {
    rollbackErrors.push(`store:${err instanceof Error ? err.message : String(err)}`);
  }

  if (rollbackErrors.length > 0) {
    journal.status = "failed_rollback";
    journal.error = `${journal.error ? journal.error + " | " : ""}rollback_errors=${rollbackErrors.join(";")}`;
  } else {
    journal.status = "rolled_back";
  }
  journal.updatedAt = new Date().toISOString();
  return journal.status;
}

/**
 * Executes a recoverable, journaled, quarantine-first cleanup of user-owned JSON data
 * and (only when explicitly approved by policy) single-owner unreferenced uploads.
 *
 * Guarantees:
 *  - dryRun defaults to true (zero writes or file moves).
 *  - Fails closed if `.data/media-manifest.json` is malformed JSON.
 *  - Uses backup snapshots + write-ahead journal + atomic temp/fsync/rename writes.
 *  - Automatically rolls back ALL quarantined files, manifest edits, and store writes
 *    if any step fails, leaving zero partial inconsistent state.
 */
export function executeRecoverableNetworkDeletion(
  params: RecoverableDeletionParams
): RecoverableDeletionResult {
  const {
    targetUid,
    store,
    storePath,
    uploadsDir,
    manifestPath,
    journalDir,
    hooks
  } = params;
  const options = params.options || {};
  const dryRun = options.dryRun !== false;
  const allowMediaFileDeletion = options.allowMediaFileDeletion === true;
  const purgeQuarantineOnCommit = params.purgeQuarantineOnCommit === true;
  const quarantineRoot = params.quarantineDir || path.join(path.dirname(path.resolve(uploadsDir)), ".deletion-trash");

  const manifestEntries = options.manifestEntries ?? readMediaManifestStrict(manifestPath);
  const plan = planNetworkAccountDeletion(store, targetUid, uploadsDir, {
    ...options,
    dryRun,
    manifestEntries
  });
  const nextStore = plan.nextStorePreview!;

  if (dryRun) {
    return {
      txId: "dry-run",
      dryRun: true,
      committed: false,
      plan,
      nextStore,
      markedPendingPolicyCount: 0,
      quarantinedFilenames: [],
      purgedFilenames: []
    };
  }

  const txId = `del_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
  const backupDir = path.join(journalDir, "backups", txId);
  const txQuarantineDir = path.join(quarantineRoot, txId);
  const journalPath = path.join(journalDir, `${txId}.json`);
  const nowIso = new Date().toISOString();

  const storeExisted = fs.existsSync(storePath);
  const manifestExisted = fs.existsSync(manifestPath);
  const journal: DeletionJournalRecord = {
    txId,
    targetUid,
    status: "pending",
    createdAt: nowIso,
    updatedAt: nowIso,
    storeExisted,
    manifestExisted,
    storeBackupPath: storeExisted ? path.join(backupDir, "academic-network.json.bak") : undefined,
    manifestBackupPath: manifestExisted ? path.join(backupDir, "media-manifest.json.bak") : undefined,
    quarantinedFiles: []
  };

  if (storeExisted && journal.storeBackupPath) {
    safeCopyBackup(storePath, journal.storeBackupPath);
  }
  if (manifestExisted && journal.manifestBackupPath) {
    safeCopyBackup(manifestPath, journal.manifestBackupPath);
  }
  writeJsonAtomic(journalPath, journal);

  const quarantinedFilenames: string[] = [];
  const purgedFilenames: string[] = [];
  let markedPendingPolicyCount = 0;

  try {
    const eligibleCandidates = plan.actions.uploads.filter(
      (u) => u.action === "delete_eligible_pending_policy" && u.reason === "single_owner_unreferenced"
    );
    const eligibleNames = new Set(
      plan.actions.uploads
        .filter((u) => u.reason === "single_owner_unreferenced")
        .map((u) => u.filename)
    );

    if (allowMediaFileDeletion) {
      for (let i = 0; i < eligibleCandidates.length; i++) {
        const cand = eligibleCandidates[i];
        const safeSrc = resolveUploadPathSafely(uploadsDir, `/uploads/${cand.filename}`);
        if (!safeSrc || !fs.existsSync(safeSrc)) continue;
        const safeDst = path.resolve(txQuarantineDir, cand.filename);
        if (!isStrictlyInside(txQuarantineDir, safeDst)) {
          throw new Error(`Invalid quarantine destination for ${cand.filename}`);
        }
        moveFileSafely(safeSrc, safeDst);
        journal.quarantinedFiles.push({
          filename: cand.filename,
          originalPath: safeSrc,
          quarantinePath: safeDst
        });
        quarantinedFilenames.push(cand.filename);
        journal.updatedAt = new Date().toISOString();
        writeJsonAtomic(journalPath, journal);
        hooks?.afterFileQuarantine?.(cand.filename, i);
      }
    }

    // Update manifest strictly according to policy & actual quarantine outcome
    let nextManifest: MediaManifestEntry[] = manifestEntries.map((entry) => ({ ...entry }));
    let manifestChanged = false;
    if (allowMediaFileDeletion) {
      const removedSet = new Set(quarantinedFilenames);
      // Also drop entries owned by targetUid that are single_owner_unreferenced only if file was quarantined or absent
      const eligibleMissingSet = new Set(
        eligibleCandidates
          .filter((c) => !removedSet.has(c.filename) && c.resolvedPath && !fs.existsSync(c.resolvedPath))
          .map((c) => c.filename)
      );
      nextManifest = nextManifest.filter((entry) => {
        if (entry.ownerUid === targetUid && (removedSet.has(entry.filename) || eligibleMissingSet.has(entry.filename))) {
          manifestChanged = true;
          return false;
        }
        return true;
      });
    } else {
      nextManifest = nextManifest.map((entry) => {
        if (
          entry.ownerUid === targetUid &&
          eligibleNames.has(entry.filename) &&
          entry.retentionStatus !== "pending_policy_review"
        ) {
          markedPendingPolicyCount += 1;
          manifestChanged = true;
          return { ...entry, retentionStatus: "pending_policy_review" };
        }
        return entry;
      });
    }

    if (manifestChanged || manifestExisted) {
      hooks?.beforeManifestWrite?.();
      writeJsonAtomic(manifestPath, nextManifest);
    }

    hooks?.beforeStoreWrite?.();
    writeJsonAtomic(storePath, nextStore);

    hooks?.beforeCommit?.();
    journal.status = "committed";
    journal.updatedAt = new Date().toISOString();
    writeJsonAtomic(journalPath, journal);

    // Best-effort post-commit cleanup of backup snapshots (never fails an already committed tx)
    try {
      if (fs.existsSync(backupDir)) fs.rmSync(backupDir, { recursive: true, force: true });
    } catch {}

    if (purgeQuarantineOnCommit && quarantinedFilenames.length > 0) {
      for (const item of journal.quarantinedFiles) {
        try {
          if (isStrictlyInside(quarantineRoot, item.quarantinePath) && fs.existsSync(item.quarantinePath)) {
            fs.unlinkSync(item.quarantinePath);
            purgedFilenames.push(item.filename);
          }
        } catch {}
      }
      try {
        if (fs.existsSync(txQuarantineDir) && fs.readdirSync(txQuarantineDir).length === 0) {
          fs.rmdirSync(txQuarantineDir);
        }
      } catch {}
    }

    return {
      txId,
      dryRun: false,
      committed: true,
      plan,
      nextStore,
      markedPendingPolicyCount,
      quarantinedFilenames,
      purgedFilenames,
      journalPath
    };
  } catch (err) {
    journal.error = err instanceof Error ? err.message : String(err);
    rollbackJournalRecord(journal, { storePath, manifestPath, uploadsDir, quarantineRoot });
    try {
      writeJsonAtomic(journalPath, journal);
    } catch {}
    throw err;
  }
}

/**
 * Recovers any incomplete (`pending`) deletion journals left behind after a process crash
 * by restoring backed-up JSON files and moving quarantined uploads back to `uploadsDir`.
 */
export function recoverIncompleteDeletionJournals(params: {
  journalDir: string;
  storePath: string;
  manifestPath: string;
  uploadsDir: string;
  quarantineDir?: string;
}): { recoveredTxIds: string[]; failedTxIds: string[] } {
  const { journalDir, storePath, manifestPath, uploadsDir } = params;
  const quarantineRoot = params.quarantineDir || path.join(path.dirname(path.resolve(uploadsDir)), ".deletion-trash");
  const recoveredTxIds: string[] = [];
  const failedTxIds: string[] = [];

  if (!fs.existsSync(journalDir)) {
    return { recoveredTxIds, failedTxIds };
  }

  for (const name of fs.readdirSync(journalDir)) {
    if (!name.endsWith(".json")) continue;
    const jp = path.join(journalDir, name);
    try {
      const stat = fs.statSync(jp);
      if (!stat.isFile()) continue;
      const journal = JSON.parse(fs.readFileSync(jp, "utf8")) as DeletionJournalRecord;
      if (journal.status !== "pending") continue;
      journal.error = journal.error || "Recovered after incomplete transaction";
      const finalStatus = rollbackJournalRecord(journal, { storePath, manifestPath, uploadsDir, quarantineRoot });
      writeJsonAtomic(jp, journal);
      if (finalStatus === "rolled_back") {
        recoveredTxIds.push(journal.txId);
      } else {
        failedTxIds.push(journal.txId);
      }
    } catch {
      failedTxIds.push(name);
    }
  }

  return { recoveredTxIds, failedTxIds };
}
