import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const distDir = path.join(rootDir, "dist");

if (!fs.existsSync(distDir)) {
  console.error("[copy-platform-assets] dist/ directory does not exist. Run vite build first.");
  process.exit(1);
}

// Explicit allowlist of public frontend assets needed by the active 7Salah Scholar platform.
// Only what the React page (index.html + src/) actually loads at runtime:
// manifest + icons (index.html/manifest.json) and the data JSON fetched by
// UniversitiesTab/profileService/AdminDashboard. Legacy platform JS/CSS
// (app.js, universities.js, config.js, ...) is NOT copied: index.html loads
// only /src/main.tsx, and /legacy-platform.html redirects to / in production,
// so those files were shipped in dist/ without ever being loaded — including
// memberKey identity code and the production config.js. The legacy files
// remain in the repository root for reference; they just no longer deploy.
const PUBLIC_ROOT_FILES = [
  "manifest.json",
  "favicon-32.png",
  "favicon.ico",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png"
];

// Guard: legacy identity/config code must never re-enter dist/ by accident.
const FORBIDDEN_DIST_FILES = ["app.js", "universities.js", "config.js", "firebase-auth.js"];

const PUBLIC_DATA_FILES = [
  "data/algerian-institutions.json",
  "data/algerian-geo-2026.json"
];

let copiedCount = 0;
for (const relPath of [...PUBLIC_ROOT_FILES, ...PUBLIC_DATA_FILES]) {
  const src = path.join(rootDir, relPath);
  if (!fs.existsSync(src)) {
    console.warn(`[copy-platform-assets] Skipping missing file: ${relPath}`);
    continue;
  }
  const dest = path.join(distDir, relPath);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  copiedCount++;
}

const distIndex = path.join(distDir, "index.html");
if (fs.existsSync(distIndex)) {
  fs.copyFileSync(distIndex, path.join(distDir, "404.html"));
}
fs.writeFileSync(path.join(distDir, ".nojekyll"), "", "utf8");

for (const relPath of FORBIDDEN_DIST_FILES) {
  if (fs.existsSync(path.join(distDir, relPath))) {
    console.error(`[copy-platform-assets] Forbidden legacy file present in dist/: ${relPath}`);
    process.exit(1);
  }
}

console.log(`[copy-platform-assets] Copied ${copiedCount} platform assets into dist/ (+ 404.html & .nojekyll).`);
