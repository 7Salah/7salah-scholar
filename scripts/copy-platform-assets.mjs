import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const distDir = path.join(rootDir, "dist");

if (!fs.existsSync(distDir)) {
  console.error("[copy-platform-assets] dist/ directory does not exist. Run vite build first.");
  process.exit(1);
}

// Explicit allowlist of public frontend assets needed by the complete 7Salah Scholar platform.
const PUBLIC_ROOT_FILES = [
  "legacy-platform.html",
  "manifest.json",
  "favicon-32.png",
  "favicon.ico",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "logo.svg",
  "logo-animated.svg",
  "logo-source.jpg",
  "salah-face.png",
  "lion.png",
  "lang-en-a1.json",
  "styles.css",
  "x.css",
  "lecture.css",
  "redesign.css",
  "languages.css",
  "design-tokens.css",
  "replace-children-fix.js",
  "theme.js",
  "config.js",
  "icons.js",
  "firebase-auth.js",
  "academic-core.js",
  "app.js",
  "network.js",
  "social.js",
  "diag.js",
  "chat.js",
  "admin.js",
  "discover.js",
  "rank.js",
  "formats.js",
  "stories.js",
  "groups.js",
  "global-universities.js",
  "universities.js",
  "translate.js",
  "calls.js",
  "maps.js",
  "rooms.js",
  "x.js",
  "lecture.js",
  "ai.js",
  "mindmap.js",
  "header-menu.js",
  "languages.js",
  "tabs-more.js",
  "sync.js",
  "platform.js"
];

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

console.log(`[copy-platform-assets] Copied ${copiedCount} platform assets into dist/ (+ 404.html & .nojekyll).`);
