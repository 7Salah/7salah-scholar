import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

const platformRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: platformRoot,
  plugins: [tailwindcss()],
  // Relative URLs work both at a subpath and on a custom domain.
  base: "./",
  server: {
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true
  },
  build: {
    outDir: fileURLToPath(new URL("./dist", import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url))
      }
    }
  }
});
