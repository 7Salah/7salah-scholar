import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  DELETED_ACCOUNT_PLACEHOLDER_NAME,
  collectLocalUploadRefs,
  extractLocalUploadFilename,
  getUserScopedLocalStorageKeys,
  planNetworkAccountDeletion,
  resolveUploadPathSafely
} from "../src/lib/accountDeletionPolicy.ts";

/**
 * Executable unit test verifying safe, non-destructive JSON store & uploads
 * account deletion planning using synthetic temporary data ONLY.
 */

const tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), "7s-del-uploads-"));

try {
  // 1. Path traversal protection checks
  assert.equal(extractLocalUploadFilename("/uploads/moment_abc-123.jpg"), "moment_abc-123.jpg");
  assert.equal(extractLocalUploadFilename("/7salah-scholar/uploads/avatar_1.png"), "avatar_1.png");
  assert.equal(extractLocalUploadFilename("/uploads/../../etc/passwd"), null);
  assert.equal(extractLocalUploadFilename("/uploads/sub/file.jpg"), null);
  assert.equal(extractLocalUploadFilename("https://example.com/uploads/x.jpg"), null);
  assert.equal(resolveUploadPathSafely(tmpUploads, "/uploads/../secret.txt"), null);
  const validResolved = resolveUploadPathSafely(tmpUploads, "/uploads/moment_safe.jpg");
  assert.ok(validResolved && validResolved.startsWith(path.resolve(tmpUploads) + path.sep));

  // Recursive upload reference scanner
  const refs = new Set();
  collectLocalUploadRefs(
    {
      nested: [{ img: "/uploads/nested_ref.png" }, { text: "see /7salah-scholar/uploads/text_ref.webp" }],
      bad: "/uploads/../../etc/passwd"
    },
    refs
  );
  assert.deepEqual([...refs].sort(), ["nested_ref.png", "text_ref.webp"]);

  // Create synthetic dummy files in temp uploads dir (never touches .data/uploads)
  for (const name of [
    "owner_only.jpg",
    "shared_media.jpg",
    "other_user.jpg",
    "room_attach.png",
    "legacy_unowned.jpg",
    "owned_by_bob_on_alice.jpg"
  ]) {
    fs.writeFileSync(path.join(tmpUploads, name), `dummy-${name}`);
  }

  // 2. Synthetic network store fixture
  const fixture = {
    profiles: {
      alice: {
        id: "alice",
        username: "alice",
        name: "Alice",
        avatarUrl: "/uploads/owner_only.jpg",
        coverUrl: "/uploads/owned_by_bob_on_alice.jpg"
      },
      bob: { id: "bob", username: "bob", name: "Bob", avatarUrl: "/uploads/other_user.jpg" }
    },
    connections: [
      { id: "c1", fromId: "alice", toId: "bob" },
      { id: "c2", fromId: "bob", toId: "carol" }
    ],
    posts: [
      {
        id: "p_solo",
        userId: "alice",
        authorName: "Alice",
        mediaUrl: "/uploads/owner_only.jpg",
        likes: ["alice", "bob"],
        viewers: ["id:alice", "id:bob", "ip:1.2.3.4"],
        comments: [{ id: "cm1", userId: "alice", authorName: "Alice", body: "Self note" }]
      },
      {
        id: "p_shared",
        userId: "alice",
        authorName: "Alice",
        mediaUrl: "/uploads/shared_media.jpg",
        likes: ["bob"],
        viewers: ["alice", "id:bob"],
        comments: [{ id: "cm2", userId: "bob", authorName: "Bob", body: "Valuable reply" }]
      },
      {
        id: "p_bob",
        userId: "bob",
        authorName: "Bob",
        mediaUrl: "/uploads/shared_media.jpg",
        likes: ["alice"],
        viewers: ["id:alice", "id:carol"],
        comments: [{ id: "cm3", userId: "alice", authorName: "Alice", body: "Nice post" }]
      }
    ],
    rooms: [
      { id: "r_solo", hostId: "alice", hostName: "Alice" },
      { id: "r_shared", hostId: "alice", hostName: "Alice" },
      { id: "r_bob", hostId: "bob", hostName: "Bob" }
    ],
    roomMessages: {
      r_solo: [{ id: "rm1", peerId: "alice", name: "Alice", text: "hi" }],
      r_shared: [
        {
          id: "rm2",
          peerId: "alice",
          name: "Alice",
          text: "welcome",
          attachment: { url: "/uploads/room_attach.png" }
        },
        { id: "rm3", peerId: "bob", name: "Bob", text: "thanks" }
      ],
      r_bob: [{ id: "rm4", peerId: "bob", name: "Bob", text: "bob room" }]
    },
    roomShared: { r_shared: { title: "Shared PDF" } },
    groups: [
      {
        id: "g_shared",
        creatorId: "alice",
        creatorName: "Alice",
        members: [
          { id: "alice", name: "Alice" },
          { id: "bob", name: "Bob" }
        ]
      }
    ],
    groupMessages: {
      g_shared: [
        { id: "gm1", userId: "alice", authorName: "Alice", body: "start" },
        { id: "gm2", userId: "bob", authorName: "Bob", body: "continue" }
      ]
    }
  };

  const manifestEntries = [
    {
      filename: "owner_only.jpg",
      ownerUid: "alice",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 10,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    },
    {
      filename: "room_attach.png",
      ownerUid: "alice",
      mimeType: "image/png",
      mediaType: "image",
      sizeBytes: 10,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    },
    {
      filename: "owned_by_bob_on_alice.jpg",
      ownerUid: "bob",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 10,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    },
    {
      filename: "other_user.jpg",
      ownerUid: "bob",
      mimeType: "image/jpeg",
      mediaType: "image",
      sizeBytes: 10,
      createdAt: "2026-12-18T00:00:00.000Z",
      retentionStatus: "active"
    }
  ];

  // 3. Default policy (retention NOT yet approved): NEVER deletes shared content or uploads
  const defaultPlan = planNetworkAccountDeletion(fixture, "alice", tmpUploads, {
    manifestEntries
  });
  assert.equal(defaultPlan.dryRun, true);
  assert.equal(defaultPlan.actions.deleteProfile, true);
  assert.deepEqual(defaultPlan.actions.deleteConnectionIds, ["c1"]);
  assert.deepEqual(defaultPlan.actions.deleteSoloPostIds, [], "Default locked policy must not delete posts yet");
  assert.deepEqual(defaultPlan.actions.removeViewerFromPostIds, ["p_solo", "p_shared", "p_bob"]);
  assert.ok(defaultPlan.actions.anonymizeSharedPostIds.includes("p_solo"));
  assert.ok(defaultPlan.actions.anonymizeSharedPostIds.includes("p_shared"));
  assert.deepEqual(defaultPlan.actions.deleteSoloRoomIds, [], "Default locked policy must not delete rooms yet");
  assert.ok(defaultPlan.actions.preserveSharedRoomIds.includes("r_shared"));
  assert.deepEqual(defaultPlan.actions.removeMemberFromGroupIds, ["g_shared"]);
  assert.deepEqual(defaultPlan.actions.transferOrPreserveGroupIds, ["g_shared"]);
  assert.ok(defaultPlan.actions.uploads.every((u) => u.action === "preserve"), "Default locked policy preserves all media files");

  // Ensure Bob's data is 100% untouched in preview and original fixture was NOT mutated
  assert.ok(fixture.profiles.alice, "Dry-run planner must never mutate input store");
  const preview = defaultPlan.nextStorePreview;
  assert.ok(preview);
  assert.equal(preview.profiles.alice, undefined);
  assert.equal(preview.profiles.bob.name, "Bob");
  assert.deepEqual(preview.connections.map((c) => c.id), ["c2"]);
  const bobPost = preview.posts.find((p) => p.id === "p_bob");
  assert.equal(bobPost.userId, "bob");
  assert.deepEqual(bobPost.likes, []);
  assert.deepEqual(bobPost.viewers, ["id:carol"]);
  assert.equal(bobPost.comments[0].authorName, DELETED_ACCOUNT_PLACEHOLDER_NAME);
  const sharedPost = preview.posts.find((p) => p.id === "p_shared");
  assert.deepEqual(sharedPost.viewers, ["id:bob"]);
  assert.equal(sharedPost.comments[0].authorName, "Bob", "Bob's comment on Alice's shared post must be preserved");
  assert.equal(preview.groups[0].members.length, 1);
  assert.equal(preview.groups[0].members[0].id, "bob");
  assert.equal(preview.groupMessages.g_shared[1].authorName, "Bob");

  // 4. Policy-approved simulation with manifest cross-check:
  //    ONLY single-owner, manifest-verified, unreferenced resources become eligible;
  //    shared content, room attachments, other users' manifest entries & legacy unowned stay protected!
  fixture.profiles.alice.coverUrl = "/uploads/legacy_unowned.jpg";
  const approvedPlan = planNetworkAccountDeletion(fixture, "alice", tmpUploads, {
    allowSharedContentDeletion: true,
    allowMediaFileDeletion: true,
    dryRun: true,
    manifestEntries
  });
  assert.deepEqual(approvedPlan.actions.deleteSoloPostIds, ["p_solo"]);
  assert.deepEqual(approvedPlan.actions.anonymizeSharedPostIds, ["p_shared"]);
  assert.deepEqual(approvedPlan.actions.deleteSoloRoomIds, ["r_solo"]);
  assert.deepEqual(approvedPlan.actions.preserveSharedRoomIds, ["r_shared"]);
  const ownerUpload = approvedPlan.actions.uploads.find((u) => u.filename === "owner_only.jpg");
  const sharedUpload = approvedPlan.actions.uploads.find((u) => u.filename === "shared_media.jpg");
  const attachUpload = approvedPlan.actions.uploads.find((u) => u.filename === "room_attach.png");
  const legacyUpload = approvedPlan.actions.uploads.find((u) => u.filename === "legacy_unowned.jpg");
  assert.equal(ownerUpload?.action, "delete_eligible_pending_policy");
  assert.equal(sharedUpload?.action, "preserve");
  assert.equal(sharedUpload?.reason, "referenced_by_shared_or_other_user");
  assert.equal(attachUpload?.action, "preserve");
  assert.equal(attachUpload?.reason, "referenced_by_shared_or_other_user");
  assert.equal(legacyUpload?.action, "preserve");
  assert.equal(legacyUpload?.reason, "legacy_unowned_pending_policy");

  // Verify manifest entry owned by Bob stays protected even if referenced on Alice's profile
  fixture.profiles.alice.coverUrl = "/uploads/owned_by_bob_on_alice.jpg";
  const crossOwnerPlan = planNetworkAccountDeletion(fixture, "alice", tmpUploads, {
    allowSharedContentDeletion: true,
    allowMediaFileDeletion: true,
    dryRun: true,
    manifestEntries
  });
  const bobOwned = crossOwnerPlan.actions.uploads.find((u) => u.filename === "owned_by_bob_on_alice.jpg");
  assert.equal(bobOwned?.action, "preserve");
  assert.equal(bobOwned?.reason, "owned_by_other_user_in_manifest");

  // Verify no temp files were actually deleted during dry-run
  assert.equal(fs.existsSync(path.join(tmpUploads, "owner_only.jpg")), true);
  assert.equal(fs.existsSync(path.join(tmpUploads, "shared_media.jpg")), true);
  assert.equal(fs.existsSync(path.join(tmpUploads, "other_user.jpg")), true);
  assert.equal(fs.existsSync(path.join(tmpUploads, "room_attach.png")), true);
  assert.equal(fs.existsSync(path.join(tmpUploads, "legacy_unowned.jpg")), true);

  // 5. localStorage inventory check
  const keys = getUserScopedLocalStorageKeys("alice");
  assert.ok(keys.includes("7s_profile_v2_alice"));
  assert.ok(keys.includes("7s_saved_posts_v1_alice"));
  assert.ok(keys.includes("7s_supa_auth"));
  assert.ok(keys.includes("7s_research_history_v1"));

  console.log(
    JSON.stringify(
      {
        status: "PASSED",
        pathTraversalBlocked: true,
        recursiveRefsProtected: true,
        viewersCleaned: true,
        defaultRetentionLockVerified: true,
        legacyUnownedPreserved: true,
        manifestCrossOwnerProtected: true,
        crossUserDataPreserved: true,
        sharedContentPreserved: true,
        sharedMediaProtected: true,
        singleOwnerMediaClassified: true,
        localStorageInventoryCount: keys.length
      },
      null,
      2
    )
  );
} finally {
  fs.rmSync(tmpUploads, { recursive: true, force: true });
}
