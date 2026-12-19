import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { createInstitutionMembershipHandlers } from "../src/lib/institutionMembershipAuthz.ts";
import { isDisposableEmail } from "../src/lib/disposable-emails.ts";

/**
 * Security regression test suite for POST/DELETE /api/institutions/:idOrSlug/join.
 * Mounts the exact handlers from src/lib/institutionMembershipAuthz.ts on an
 * isolated Express server with an in-memory store and verifies:
 * - Missing/malformed/invalid Bearer tokens -> 401
 * - Disposable email accounts -> 403 DISPOSABLE_EMAIL
 * - Identity mismatch (memberKey/member_key/userId/user_id/uid in body or query) -> 403 IDENTITY_MISMATCH
 * - Role & memberCount spoofing ignored (server forces role="member" and DB count)
 * - Unauthorized cross-user removal rejected without altering victim membership
 * - Non-existent institution -> 404
 * - Legitimate self-service join, idempotent update, multi-user isolation, and leave -> 200
 */

const TOKENS = {
  tok_alice: { uid: "uid_alice", email: "alice@usthb.dz", email_verified: true, name: "Alice" },
  tok_bob: { uid: "uid_bob", email: "bob@univ-oran1.dz", email_verified: true, name: "Bob" },
  tok_disp: { uid: "uid_disp", email: "temp@mailinator.com", email_verified: true, name: "Temp" },
  tok_nouid: { email: "nouid@example.edu", email_verified: true }
};

const institutions = new Map([
  [1, { id: 1, slug: "usthb", nameAr: "جامعة هواري بومدين", nameFr: "USTHB", memberCount: 0 }],
  [2, { id: 2, slug: "univ-oran1", nameAr: "جامعة وهران 1", nameFr: "Université d'Oran 1", memberCount: 0 }]
]);

const members = new Map(); // `${instId}:${memberKey}` -> row
const profiles = new Map(); // uid -> primary institution

function countMembers(instId) {
  let total = 0;
  for (const row of members.values()) {
    if (row.institutionId === instId) total++;
  }
  return total;
}

const app = express();
app.use(express.json());

const handlers = createInstitutionMembershipHandlers({
  verifyIdToken: async (token) => {
    const rec = TOKENS[token];
    if (!rec) throw new Error("Invalid ID token");
    return rec;
  },
  isDisposableEmail,
  findInstitution: async (idOrSlug) => {
    const raw = String(idOrSlug || "").trim().toLowerCase();
    for (const inst of institutions.values()) {
      if (String(inst.id) === raw || inst.slug === raw) return { ...inst };
    }
    return null;
  },
  joinInstitution: async ({
    institution,
    memberKey,
    memberName,
    memberHandle,
    academicLevel,
    faculty,
    setAsPrimary,
    actor
  }) => {
    const key = `${institution.id}:${memberKey}`;
    const existing = members.get(key);
    members.set(key, {
      institutionId: institution.id,
      memberKey,
      memberName,
      memberHandle,
      academicLevel: academicLevel || existing?.academicLevel || "",
      faculty: faculty || existing?.faculty || "",
      role: "member"
    });
    const total = countMembers(institution.id);
    const updated = { ...institution, memberCount: total };
    institutions.set(institution.id, updated);
    if (setAsPrimary) {
      profiles.set(actor.uid, {
        institutionId: institution.id,
        university: institution.nameAr,
        faculty,
        academicLevel
      });
    }
    return { institution: updated, memberCount: total };
  },
  leaveInstitution: async ({ institution, memberKey }) => {
    members.delete(`${institution.id}:${memberKey}`);
    const total = countMembers(institution.id);
    const updated = { ...institution, memberCount: total };
    institutions.set(institution.id, updated);
    return { institution: updated, memberCount: total };
  }
});

app.post(
  "/api/institutions/:idOrSlug/join",
  handlers.requireVerifiedMember,
  handlers.handleJoin
);
app.delete(
  "/api/institutions/:idOrSlug/join",
  handlers.requireVerifiedMember,
  handlers.handleLeave
);

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function req(method, path, { token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = token.startsWith("RAW:") ? token.slice(4) : `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

const passed = [];
async function check(name, fn) {
  await fn();
  passed.push(name);
}

try {
  await check("Unauthenticated POST with spoofed memberKey returns 401", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", {
      body: { memberKey: "uid_alice", memberName: "Fake Alice" }
    });
    assert.equal(r.status, 401);
    assert.equal(members.size, 0);
  });

  await check("Unauthenticated DELETE with spoofed memberKey query/body returns 401", async () => {
    const rq = await req("DELETE", "/api/institutions/usthb/join?memberKey=uid_alice");
    const rb = await req("DELETE", "/api/institutions/usthb/join", {
      body: { member_key: "uid_alice" }
    });
    assert.equal(rq.status, 401);
    assert.equal(rb.status, 401);
  });

  await check("Malformed Authorization header returns 401", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", {
      token: "RAW:Basic dXNlcjpwYXNz"
    });
    assert.equal(r.status, 401);
  });

  await check("Invalid Bearer token returns 401 on POST and DELETE", async () => {
    const r1 = await req("POST", "/api/institutions/usthb/join", {
      token: "invalid_tok",
      body: { memberKey: "uid_alice" }
    });
    const r2 = await req("DELETE", "/api/institutions/usthb/join?memberKey=uid_alice", {
      token: "invalid_tok"
    });
    assert.equal(r1.status, 401);
    assert.equal(r2.status, 401);
  });

  await check("Decoded token missing uid returns 401", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", { token: "tok_nouid" });
    assert.equal(r.status, 401);
  });

  await check("Disposable email token returns 403 DISPOSABLE_EMAIL", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", { token: "tok_disp" });
    assert.equal(r.status, 403);
    assert.equal(r.json?.code, "DISPOSABLE_EMAIL");
    assert.equal(members.size, 0);
  });

  await check("Authorized Alice joins USTHB without supplying memberKey; role/count spoofing ignored", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", {
      token: "tok_alice",
      body: {
        memberName: "Alice Benali",
        memberHandle: "alice_b",
        faculty: "Informatique",
        academicLevel: "m1",
        role: "admin",
        isAdmin: true,
        memberCount: 9999
      }
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.institution?.joined, true);
    assert.equal(r.json?.memberCount, 1);
    const stored = members.get("1:uid_alice");
    assert.ok(stored);
    assert.equal(stored.role, "member");
    assert.equal(profiles.get("uid_alice")?.institutionId, 1);
  });

  await check("Bob cannot overwrite Alice's membership via memberKey/member_key/userId/uid spoofing", async () => {
    for (const payload of [
      { memberKey: "uid_alice", memberName: "Hacked" },
      { member_key: "uid_alice", memberName: "Hacked" },
      { userId: "uid_alice", memberName: "Hacked" },
      { user_id: "uid_alice", memberName: "Hacked" },
      { uid: "uid_alice", memberName: "Hacked" }
    ]) {
      const r = await req("POST", "/api/institutions/usthb/join", {
        token: "tok_bob",
        body: payload
      });
      assert.equal(r.status, 403);
      assert.equal(r.json?.code, "IDENTITY_MISMATCH");
    }
    const rQuery = await req("POST", "/api/institutions/usthb/join?memberKey=uid_alice", {
      token: "tok_bob",
      body: { memberName: "Hacked Query" }
    });
    assert.equal(rQuery.status, 403);
    assert.equal(rQuery.json?.code, "IDENTITY_MISMATCH");
    assert.equal(members.get("1:uid_alice")?.memberName, "Alice Benali");
    assert.equal(countMembers(1), 1);
  });

  await check("Bob cannot remove Alice's membership via query or body memberKey", async () => {
    const rq = await req("DELETE", "/api/institutions/usthb/join?memberKey=uid_alice", {
      token: "tok_bob"
    });
    const rb = await req("DELETE", "/api/institutions/usthb/join", {
      token: "tok_bob",
      body: { memberKey: "uid_alice" }
    });
    const rs = await req("DELETE", "/api/institutions/usthb/join?member_key=uid_alice", {
      token: "tok_bob"
    });
    assert.equal(rq.status, 403);
    assert.equal(rb.status, 403);
    assert.equal(rs.status, 403);
    assert.equal(rq.json?.code, "IDENTITY_MISMATCH");
    assert.ok(members.has("1:uid_alice"));
    assert.equal(countMembers(1), 1);
  });

  await check("Idempotent POST by Alice with matching memberKey updates metadata without duplicating", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", {
      token: "tok_alice",
      body: { memberKey: "uid_alice", memberName: "Alice Updated", academicLevel: "m2" }
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.memberCount, 1);
    assert.equal(members.get("1:uid_alice")?.memberName, "Alice Updated");
    assert.equal(members.get("1:uid_alice")?.academicLevel, "m2");
  });

  await check("Legitimate Bob joins USTHB; both Alice and Bob preserved", async () => {
    const r = await req("POST", "/api/institutions/usthb/join", {
      token: "tok_bob",
      body: { memberName: "Bob Mansouri", memberHandle: "bob_m" }
    });
    assert.equal(r.status, 200);
    assert.equal(r.json?.memberCount, 2);
    assert.ok(members.has("1:uid_alice"));
    assert.ok(members.has("1:uid_bob"));
  });

  await check("Non-existent institution returns 404 on authorized POST and DELETE", async () => {
    const r1 = await req("POST", "/api/institutions/nonexistent-uni/join", { token: "tok_alice" });
    const r2 = await req("DELETE", "/api/institutions/nonexistent-uni/join", { token: "tok_alice" });
    assert.equal(r1.status, 404);
    assert.equal(r2.status, 404);
  });

  await check("Authorized Alice leaves USTHB; Bob's membership remains untouched", async () => {
    const r = await req("DELETE", "/api/institutions/usthb/join", { token: "tok_alice" });
    assert.equal(r.status, 200);
    assert.equal(r.json?.institution?.joined, false);
    assert.equal(r.json?.memberCount, 1);
    assert.equal(members.has("1:uid_alice"), false);
    assert.equal(members.has("1:uid_bob"), true);
  });

  await check("Repeated DELETE by Alice is idempotent and leaves Bob untouched", async () => {
    const r = await req("DELETE", "/api/institutions/usthb/join", { token: "tok_alice" });
    assert.equal(r.status, 200);
    assert.equal(r.json?.memberCount, 1);
    assert.equal(members.has("1:uid_bob"), true);
  });

  console.log(JSON.stringify({ status: "PASSED", passed: passed.length, checks: passed }, null, 2));
} finally {
  await new Promise((resolve) => server.close(resolve));
}
