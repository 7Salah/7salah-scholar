import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config({ path: [".env.local", ".env"] });

const databaseUrl = process.env.DATABASE_URL?.trim();
const sqlHost = process.env.SQL_HOST?.trim();
const sqlDbName = process.env.SQL_DB_NAME?.trim();
const user = (process.env.SQL_ADMIN_USER || process.env.SQL_USER)?.trim();
const password = (process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD)?.trim();
const parsedPort = Number(process.env.SQL_PORT);
const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5432;

function buildDbCredentials() {
  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      const host = parsed.hostname;
      const urlPort = parsed.port ? Number(parsed.port) : 5432;
      const dbName = parsed.pathname.replace(/^\/+/, "") || "postgres";
      const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
      const isLocal =
        host === "localhost" || host === "127.0.0.1" || host === "::1";
      const useSsl =
        process.env.SQL_SSL === "false"
          ? false
          : process.env.SQL_SSL === "true" ||
              (sslMode ? sslMode !== "disable" : !isLocal)
            ? sslMode === "verify-full"
              ? { rejectUnauthorized: true }
              : { rejectUnauthorized: false }
            : false;

      return {
        host,
        port: Number.isInteger(urlPort) && urlPort > 0 ? urlPort : 5432,
        user: decodeURIComponent(parsed.username || ""),
        password: decodeURIComponent(parsed.password || ""),
        database: dbName,
        ssl: useSsl,
      };
    } catch {
      return { url: databaseUrl };
    }
  }

  if (!sqlHost || !sqlDbName || !user || !password) {
    throw new Error(
      "DATABASE_URL is not set. Provide DATABASE_URL (recommended for PostgreSQL/Supabase) or set SQL_HOST, SQL_DB_NAME, SQL_USER (or SQL_ADMIN_USER), and SQL_PASSWORD (or SQL_ADMIN_PASSWORD)."
    );
  }

  return {
    host: sqlHost,
    port,
    user,
    password,
    database: sqlDbName,
    ssl: !sqlHost.startsWith("/") && process.env.SQL_SSL === "true" ? { rejectUnauthorized: false } : false,
  };
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: buildDbCredentials(),
  verbose: true,
});
