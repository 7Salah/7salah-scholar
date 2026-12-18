import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const service = await readFile(new URL("../src/research/firestoreService.ts", import.meta.url), "utf8");
const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");

const inventoryMatch = service.match(
  /const USER_OWNED_FIRESTORE_SUBCOLLECTIONS = \[([^\]]*)\] as const;/
);
assert.ok(inventoryMatch, "Firestore account-deletion inventory must be declared centrally");

const inventory = [...inventoryMatch[1].matchAll(/"([a-zA-Z0-9_-]+)"/g)].map((match) => match[1]);
assert.ok(inventory.length > 0, "Firestore account-deletion inventory must not be empty");
assert.equal(new Set(inventory).size, inventory.length, "Firestore account-deletion inventory must not contain duplicates");

const directlyUsedUserCollections = [
  ...service.matchAll(/collection\(db,\s*"users",\s*uid,\s*"([^"]+)"\)/g)
].map((match) => match[1]);
for (const collectionName of new Set(directlyUsedUserCollections)) {
  assert.ok(
    inventory.includes(collectionName),
    `User-owned Firestore collection "${collectionName}" is missing from the account-deletion inventory`
  );
}

assert.match(
  service,
  /for \(const sub of USER_OWNED_FIRESTORE_SUBCOLLECTIONS\)/,
  "Account deletion must iterate the central Firestore inventory"
);

for (const collectionName of inventory) {
  assert.ok(
    rules.includes(`match /${collectionName}/`),
    `Firestore rules must explicitly cover user-owned collection "${collectionName}"`
  );
  assert.match(
    service,
    new RegExp(`collection\\(db, "users", uid, sub\\)[\\s\\S]{0,500}limit\\(200\\)`),
    "Account deletion must drain each inventoried subcollection in bounded batches"
  );
}

assert.match(service, /getDoc\(doc\(db, "waitlist", uid\)\)/, "Account deletion must inspect the user's waitlist document");
assert.match(service, /deleteDoc\(doc\(db, "waitlist", uid\)\)/, "Account deletion must delete the user's waitlist document");
assert.match(service, /deleteDoc\(doc\(db, "users", uid\)\)/, "Account deletion must delete the user's Firestore parent document");
assert.match(rules, /match \/waitlist\/\{userId\}/, "Firestore rules must explicitly cover waitlist ownership");

console.log("Account-deletion Firestore inventory guard checks passed.");
