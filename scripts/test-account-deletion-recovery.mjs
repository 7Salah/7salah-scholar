import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  executeRecoverableNetworkDeletion,
  recoverIncompleteDeletionJournals
} from "../src/lib/accountDeletionExecutor.ts";
import {
  appendMediaManifestEntry,
  readMediaManifestStrict,
  writeJsonAtomic
} from "../src/lib/mediaUploadSecurity.ts";

/**
 * Executable automated test verifying recoverable, journaled JSON + uploads deletion,
 * rollback on mid-transaction failure, crash recovery, corrupt-manifest fail-closed,
 * cross-user isolation, and usage-analytics deletion using isolated temp fixtures ONLY.
 */

function makeFixture(rootDir) {
  const uploadsDir = path.join(rootDir, "uploads");
  const journalDir = path.join(rootDir, ".deletion-journal");
  const quarantineDir = path.join(rootDir, ".deletion-trash");
  const storePath = path.join(rootDir, "academic-network.json");
  const manifestPath = path.join(rootDir, "media-manifest.json");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const files = [
    "alice_solo.jpg",
    "shared_post.png",
    "room_shared_pdf.jpg",
    "legacy_unowned.jpg",
    "bob_private.jpg"
  ];
  for (const f of files) {
    fs.writeFileSync(path.join(uploadsDir, f), `bytes:${f}`);
  }

  const store = {
    profiles: {
      alice: { id: "alice", username: "alice", name: "Alice", avatarUrl: "/uploads/alice_solo.jpg" },
      bob: { id: "bob", username: "bob", name: "Bob", avatarUrl: "/uploads/bob_private.jpg" }
    },
    connections: [
      { id: "c_ab", fromId: "alice", toId: "bob" },
      { id: "c_bc", fromId: "bob", toId: "carol" }
    ],
    rooms: [
      { id: "r_alice_solo", hostId: "alice", hostName: "Alice" },
      { id: "r_shared", hostId: "alice", hostName: "Alice", linkedItem: { url: "/uploads/room_shared_pdf.jpg" } }
    ],
    roomMessages: {
      r_alice_solo: [{ id: "m1", peerId: "alice", name: "Alice", text: "solo" }],
      r_shared: [
        { id: "m2", peerId: "alice", name: "Alice", text: "hello" },
        { id: "m3", peerId: "bob", name: "Bob", text: "hi" }
      ]
    },
    roomShared: { r_shared: { asset: "/uploads/room_shared_pdf.jpg" } },
    posts: [
      {
        id: "p_alice_solo",
        userId: "alice",
        authorName: "Alice",
        mediaUrl: "/uploads/alice_solo.jpg",
        likes: ["alice", "bob"],
        viewers: ["id:alice", "id:bob"],
        comments: []
      },
      {
        id: "p_shared",
        userId: "alice",
        authorName: "Alice",
        mediaUrl: "/uploads/shared_post.png",
        likes: ["bob"],
        viewers: ["alice", "id:bob"],
        comments: [{ id: "cm_b", userId: "bob", authorName: "Bob", body: "keep this" }]
      },
      {
        id: "p_bob",
        userId: "bob",
        authorName: "Bob",
        mediaUrl: "/uploads/bob_private.jpg",
        likes: ["alice"],
        viewers: ["id:alice", "id:carol"],
        comments: []
      }
    ],
    groups: [
      {
        id: "g_1",
        creatorId: "alice",
        creatorName: "Alice",
        members: [
          { id: "alice", name: "Alice" },
          { id: "bob", name: "Bob" }
        ]
      }
    ],
    groupMessages: {
      g_1: [
        { id: "gm_a", userId: "alice", authorName: "Alice", body: "first" },
        { id: "gm_b", userId: "bob", authorName: "Bob", body: "second" }
      ]
    }
  };

  const manifest = [
    {
      filename: "alice_solo.jpg",
      ownerUid: "alice",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 20,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    },
    {
      filename: "shared_post.png",
      ownerUid: "alice",
      mimeType: "image/png",
      mediaType: "image",
      sizeBytes: 20,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    },
    {
      filename: "room_shared_pdf.jpg",
      ownerUid: "alice",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 20,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    },
    {
      filename: "bob_private.jpg",
      ownerUid: "bob",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 20,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    }
  ];

  writeJsonAtomic(storePath, store);
  writeJsonAtomic(manifestPath, manifest);

  return { uploadsDir, journalDir, quarantineDir, storePath, manifestPath, store, manifest };
}

const baseTmp = fs.mkdtempSync(path.join(os.tmpdir(), "7s-del-recovery-"));

try {
  // 1. Corrupt manifest MUST fail closed instead of silently wiping ownership records
  {
    const dir = path.join(baseTmp, "corrupt-manifest");
    const fx = makeFixture(dir);
    fs.writeFileSync(fx.manifestPath, "{not-valid-json", "utf8");
    assert.throws(() => readMediaManifestStrict(fx.manifestPath));
    assert.throws(() =>
      appendMediaManifestEntry(fx.manifestPath, {
        filename: "new.jpg",
        ownerUid: "alice",
        mimeType: "image/jpeg",
        mediaType: "image",
        sizeBytes: 12,
        createdAt: new Date().toISOString(),
        retentionStatus: "active"
      })
    );
    assert.equal(fs.readFileSync(fx.manifestPath, "utf8"), "{not-valid-json", "Corrupt manifest must not be overwritten");
  }

  // 2. Policy-locked execution (default production mode): personal records cleaned, shared & files preserved
  {
    const dir = path.join(baseTmp, "policy-locked");
    const fx = makeFixture(dir);
    const res = executeRecoverableNetworkDeletion({
      targetUid: "alice",
      store: fx.store,
      storePath: fx.storePath,
      uploadsDir: fx.uploadsDir,
      manifestPath: fx.manifestPath,
      journalDir: fx.journalDir,
      quarantineDir: fx.quarantineDir,
      options: {
        allowSharedContentDeletion: false,
        allowMediaFileDeletion: false,
        dryRun: false
      }
    });
    assert.equal(res.committed, true);
    assert.equal(res.quarantinedFilenames.length, 0);
    const savedStore = JSON.parse(fs.readFileSync(fx.storePath, "utf8"));
    assert.equal(savedStore.profiles.alice, undefined);
    assert.equal(savedStore.profiles.bob.name, "Bob");
    assert.deepEqual(savedStore.connections.map((c) => c.id), ["c_bc"]);
    assert.equal(savedStore.posts.length, 3, "No posts deleted under locked policy");
    assert.deepEqual(savedStore.posts.find((p) => p.id === "p_bob").likes, []);
    assert.deepEqual(savedStore.posts.find((p) => p.id === "p_bob").viewers, ["id:carol"]);
    assert.equal(savedStore.posts.find((p) => p.id === "p_shared").comments[0].authorName, "Bob");
    assert.equal(savedStore.groups[0].members.length, 1);
    assert.equal(savedStore.groups[0].members[0].id, "bob");
    assert.equal(savedStore.groupMessages.g_1[1].authorName, "Bob");

    // All upload files stay on disk when policy is locked
    for (const f of ["alice_solo.jpg", "shared_post.png", "room_shared_pdf.jpg", "legacy_unowned.jpg", "bob_private.jpg"]) {
      assert.equal(fs.existsSync(path.join(fx.uploadsDir, f)), true);
    }
    const savedManifest = readMediaManifestStrict(fx.manifestPath);
    assert.equal(savedManifest.length, 4);
    assert.equal(savedManifest.find((m) => m.filename === "bob_private.jpg").retentionStatus, "active");
  }

  // 3. Approved policy execution: ONLY single-owner unreferenced manifest-verified file quarantined
  {
    const dir = path.join(baseTmp, "approved-quarantine");
    const fx = makeFixture(dir);
    const res = executeRecoverableNetworkDeletion({
      targetUid: "alice",
      store: fx.store,
      storePath: fx.storePath,
      uploadsDir: fx.uploadsDir,
      manifestPath: fx.manifestPath,
      journalDir: fx.journalDir,
      quarantineDir: fx.quarantineDir,
      options: {
        allowSharedContentDeletion: true,
        allowMediaFileDeletion: true,
        dryRun: false
      }
    });
    assert.equal(res.committed, true);
    assert.deepEqual(res.quarantinedFilenames, ["alice_solo.jpg"]);
    assert.equal(fs.existsSync(path.join(fx.uploadsDir, "alice_solo.jpg")), false);
    assert.equal(fs.existsSync(path.join(fx.quarantineDir, res.txId, "alice_solo.jpg")), true);
    // Shared, room-referenced, legacy unowned, and Bob's files MUST stay untouched in uploadsDir
    for (const f of ["shared_post.png", "room_shared_pdf.jpg", "legacy_unowned.jpg", "bob_private.jpg"]) {
      assert.equal(fs.existsSync(path.join(fx.uploadsDir, f)), true, `${f} must remain in uploadsDir`);
    }
    const savedManifest = readMediaManifestStrict(fx.manifestPath);
    assert.deepEqual(
      savedManifest.map((m) => m.filename).sort(),
      ["bob_private.jpg", "room_shared_pdf.jpg", "shared_post.png"]
    );
    const savedStore = JSON.parse(fs.readFileSync(fx.storePath, "utf8"));
    assert.deepEqual(savedStore.posts.map((p) => p.id).sort(), ["p_bob", "p_shared"]);
    assert.deepEqual(savedStore.rooms.map((r) => r.id), ["r_shared"]);
  }

  // 4. Automatic rollback when failure happens after quarantine / before manifest / before store write
  for (const hookName of ["afterFileQuarantine", "beforeManifestWrite", "beforeStoreWrite"]) {
    const dir = path.join(baseTmp, `rollback-${hookName}`);
    const fx = makeFixture(dir);
    const origStoreText = fs.readFileSync(fx.storePath, "utf8");
    const origManifestText = fs.readFileSync(fx.manifestPath, "utf8");

    assert.throws(() =>
      executeRecoverableNetworkDeletion({
        targetUid: "alice",
        store: fx.store,
        storePath: fx.storePath,
        uploadsDir: fx.uploadsDir,
        manifestPath: fx.manifestPath,
        journalDir: fx.journalDir,
        quarantineDir: fx.quarantineDir,
        options: {
          allowSharedContentDeletion: true,
          allowMediaFileDeletion: true,
          dryRun: false
        },
        hooks: {
          [hookName]: () => {
            throw new Error(`Simulated failure at ${hookName}`);
          }
        }
      })
    );

    assert.equal(fs.readFileSync(fx.storePath, "utf8"), origStoreText, `Store must roll back on ${hookName}`);
    assert.equal(fs.readFileSync(fx.manifestPath, "utf8"), origManifestText, `Manifest must roll back on ${hookName}`);
    assert.equal(fs.existsSync(path.join(fx.uploadsDir, "alice_solo.jpg")), true, `File must return on ${hookName}`);
    assert.equal(fs.existsSync(path.join(fx.uploadsDir, "bob_private.jpg")), true);
    const journalFiles = fs.readdirSync(fx.journalDir).filter((n) => n.endsWith(".json"));
    assert.equal(journalFiles.length, 1);
    const j = JSON.parse(fs.readFileSync(path.join(fx.journalDir, journalFiles[0]), "utf8"));
    assert.equal(j.status, "rolled_back", `Journal must record rolled_back on ${hookName}`);
  }

  // 5. Crash recovery rolls back an interrupted `pending` journal left on disk
  {
    const dir = path.join(baseTmp, "crash-recovery");
    const fx = makeFixture(dir);
    const txId = "del_crash_sim";
    const bakDir = path.join(fx.journalDir, "backups", txId);
    fs.mkdirSync(bakDir, { recursive: true });
    const origStore = fs.readFileSync(fx.storePath, "utf8");
    const origManifest = fs.readFileSync(fx.manifestPath, "utf8");
    fs.writeFileSync(path.join(bakDir, "academic-network.json.bak"), origStore, "utf8");
    fs.writeFileSync(path.join(bakDir, "media-manifest.json.bak"), origManifest, "utf8");

    const qPath = path.join(fx.quarantineDir, txId, "alice_solo.jpg");
    fs.mkdirSync(path.dirname(qPath), { recursive: true });
    fs.renameSync(path.join(fx.uploadsDir, "alice_solo.jpg"), qPath);
    fs.writeFileSync(fx.storePath, JSON.stringify({ profiles: {} }), "utf8");

    writeJsonAtomic(path.join(fx.journalDir, `${txId}.json`), {
      txId,
      targetUid: "alice",
      status: "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      storeExisted: true,
      manifestExisted: true,
      storeBackupPath: path.join(bakDir, "academic-network.json.bak"),
      manifestBackupPath: path.join(bakDir, "media-manifest.json.bak"),
      quarantinedFiles: [
        {
          filename: "alice_solo.jpg",
          originalPath: path.join(fx.uploadsDir, "alice_solo.jpg"),
          quarantinePath: qPath
        }
      ]
    });

    const rec = recoverIncompleteDeletionJournals({
      journalDir: fx.journalDir,
      storePath: fx.storePath,
      manifestPath: fx.manifestPath,
      uploadsDir: fx.uploadsDir,
      quarantineDir: fx.quarantineDir
    });
    assert.deepEqual(rec.recoveredTxIds, [txId]);
    assert.deepEqual(rec.failedTxIds, []);
    assert.equal(fs.readFileSync(fx.storePath, "utf8"), origStore);
    assert.equal(fs.readFileSync(fx.manifestPath, "utf8"), origManifest);
    assert.equal(fs.existsSync(path.join(fx.uploadsDir, "alice_solo.jpg")), true);
  }

  // 6. Isolated usage-analytics deletion test (preserves bob & anonymous aggregates)
  {
    const dir = path.join(baseTmp, "usage-analytics");
    fs.mkdirSync(dir, { recursive: true });
    const usagePath = path.join(dir, "7salah-usage.json");
    const today = new Date().toISOString().slice(0, 10);
    writeJsonAtomic(usagePath, {
      users: {
        alice: { uid: "alice", createdDay: today, activeDays: [today], totalSearches: 3, lastSeenAt: 1 },
        bob: { uid: "bob", createdDay: today, activeDays: [today], totalSearches: 2, lastSeenAt: 2 }
      },
      dailyQuota: {
        [today]: { "uid:alice": 3, "uid:bob": 2, "ip:abcdef": 1 }
      },
      searches: [{ day: today, topicKey: "optics", topicDisplay: "Optics", language: "en", isGuest: false, ts: 1 }],
      waitlist: {
        "uid:alice": { key: "uid:alice", uid: "alice", email: "alice@example.test", language: "en", priceChoice: "under_2", createdAt: "x", updatedAt: "x" },
        "uid:bob": { key: "uid:bob", uid: "bob", email: "bob@example.test", language: "en", priceChoice: "nothing", createdAt: "x", updatedAt: "x" }
      },
      feedback: [{ id: "fb1", topic: "Optics", language: "en", rating: "helpful", comment: "great", day: today, ts: 1 }],
      linkReports: [{ id: "r1", topic: "Optics", sourceTitle: "S", sourceUrl: "https://example.test", reason: "broken", note: "404", language: "en", day: today, ts: 1 }]
    });

    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "-e",
        `import { deleteUserAnalyticsData } from "./src/usage-analytics.ts"; deleteUserAnalyticsData("alice", "alice@example.test");`
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env, DATA_DIR: dir },
        stdio: "pipe"
      }
    );

    const after = JSON.parse(fs.readFileSync(usagePath, "utf8"));
    assert.equal(after.users.alice, undefined);
    assert.equal(after.users.bob.uid, "bob");
    assert.equal(after.dailyQuota[today]["uid:alice"], undefined);
    assert.equal(after.dailyQuota[today]["uid:bob"], 2);
    assert.equal(after.dailyQuota[today]["ip:abcdef"], 1);
    assert.equal(after.waitlist["uid:alice"], undefined);
    assert.equal(after.waitlist["uid:bob"].email, "bob@example.test");
    assert.equal(after.searches.length, 1);
    assert.equal(after.feedback.length, 1);
    assert.equal(after.linkReports.length, 1);
  }

  console.log(
    JSON.stringify(
      {
        status: "PASSED",
        corruptManifestFailClosed: true,
        policyLockedDeletionVerified: true,
        approvedQuarantineIsolated: true,
        rollbackAfterQuarantineVerified: true,
        rollbackBeforeManifestVerified: true,
        rollbackBeforeStoreVerified: true,
        crashJournalRecoveryVerified: true,
        usageAnalyticsDeletionIsolated: true
      },
      null,
      2
    )
  );
} finally {
  fs.rmSync(baseTmp, { recursive: true, force: true });
}
