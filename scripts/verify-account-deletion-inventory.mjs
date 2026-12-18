import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const sourceRoot = join(projectRoot, "src");
const servicePath = new URL("../src/research/firestoreService.ts", import.meta.url);
const service = await readFile(servicePath, "utf8");
const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectSourceFiles(path));
    } else if (/\.(?:ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

const files = await collectSourceFiles(sourceRoot);
const sourceFiles = await Promise.all(files.map(async (path) => ({
  path,
  relativePath: relative(projectRoot, path),
  content: await readFile(path, "utf8")
})));

const inventoryMatch = service.match(
  /const USER_OWNED_FIRESTORE_SUBCOLLECTIONS = \[([^\]]*)\] as const;/
);
assert.ok(inventoryMatch, "Firestore account-deletion inventory must be declared centrally");

const inventory = [...inventoryMatch[1].matchAll(/"([a-zA-Z0-9_-]+)"/g)].map((match) => match[1]);
assert.ok(inventory.length > 0, "Firestore account-deletion inventory must not be empty");
assert.equal(new Set(inventory).size, inventory.length, "Firestore account-deletion inventory must not contain duplicates");

const discoveredCollections = [];
for (const file of sourceFiles) {
  for (const match of file.content.matchAll(/collection\(\s*\w+\s*,\s*"users"\s*,\s*\w+\s*,\s*"([^"]+)"\s*\)/g)) {
    discoveredCollections.push({ name: match[1], file: file.relativePath });
  }
}
for (const { name, file } of discoveredCollections) {
  assert.ok(
    inventory.includes(name),
    `User-owned Firestore collection "${name}" used in ${file} is missing from the account-deletion inventory`
  );
}

assert.match(
  service,
  /for \(const sub of USER_OWNED_FIRESTORE_SUBCOLLECTIONS\)/,
  "Account deletion must iterate the central Firestore inventory"
);
assert.match(service, /while \(true\)\s*\{[\s\S]*?if \(snap\.empty\) break;/,
  "Account deletion must continue paging until an inventoried subcollection is empty");
assert.match(
  service,
  /getDocs\\(query\\(collection\\(db, "users", uid, sub\\), limit\\(200\\)\\)\\)/,
  "Account deletion must enumerate every document under the authenticated user's subcollection in bounded batches"
);
assert.match(service, /snap\.docs\.forEach\(\(d\) => batch\.delete\(d\.ref\)\)/,
  "Account deletion must enqueue every document in the selected batch");
assert.match(service, /await withTimeout\(batch\.commit\(\)/,
  "Account deletion must await each deletion batch commit");
assert.match(service, /handleFirestoreError\(error, OperationType\.DELETE, subPath\)/,
  "A failed subcollection cleanup must propagate as a deletion failure");

for (const collectionName of inventory) {
  assert.ok(
    rules.includes(`match /${collectionName}/`),
    `Firestore rules must explicitly cover user-owned collection "${collectionName}"`
  );
}

assert.match(service, /getDoc\(doc\(db, "waitlist", uid\)\)/, "Account deletion must inspect the user's waitlist document");
assert.match(service, /deleteDoc\(doc\(db, "waitlist", uid\)\)/, "Account deletion must delete the user's waitlist document");
assert.match(service, /deleteDoc\(doc\(db, "users", uid\)\)/, "Account deletion must delete the user's Firestore parent document");
assert.match(rules, /match \/waitlist\/\{userId\}/, "Firestore rules must explicitly cover waitlist ownership");

console.log(`Account-deletion Firestore inventory guard passed (${inventory.length} collections; ${sourceFiles.length} source files scanned).`);
