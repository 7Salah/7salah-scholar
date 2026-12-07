import * as dotenv from 'dotenv';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

dotenv.config({ path: ['.env.local', '.env'] });

declare global {
  var _postgresPool: Pool | undefined;
  var _postgresMissingConfigLogged: boolean | undefined;
}

export const isDatabaseConfigured = (): boolean =>
  Boolean(process.env.DATABASE_URL?.trim() || process.env.SQL_HOST?.trim());

function isUnixSocketHost(host?: string): boolean {
  return Boolean(host && host.startsWith('/'));
}

function resolveSslConfig(databaseUrl?: string, sqlHost?: string): { rejectUnauthorized: boolean } | undefined {
  if (process.env.SQL_SSL === 'false') return undefined;

  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      const queryHost = parsed.searchParams.get('host');
      if (isUnixSocketHost(queryHost || undefined)) return undefined;
      if (process.env.SQL_SSL === 'true') return { rejectUnauthorized: false };
      const host = parsed.hostname.toLowerCase();
      const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
      if (sslMode === 'disable') return undefined;
      if (sslMode === 'verify-full') return { rejectUnauthorized: true };
      const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
      if (sslMode || !isLocal) {
        return { rejectUnauthorized: false };
      }
    } catch {
      if (process.env.SQL_SSL === 'true') return { rejectUnauthorized: false };
    }
    return undefined;
  }

  // Unix domain sockets (e.g. /app/cloudsql/...) do not support PostgreSQL TLS handshakes
  if (isUnixSocketHost(sqlHost)) return undefined;
  if (process.env.SQL_SSL === 'true') return { rejectUnauthorized: false };
  return undefined;
}

function createMissingConfigError(): Error {
  const err = new Error(
    'DATABASE_URL is not configured in environment variables (and SQL_HOST is unset).'
  ) as Error & { code?: string };
  err.code = 'DB_NOT_CONFIGURED';
  return err;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    const sqlHost = process.env.SQL_HOST?.trim();
    const ssl = resolveSslConfig(databaseUrl, sqlHost);
    const parsedPort = Number(process.env.SQL_PORT);
    const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5432;

    if (!databaseUrl && !sqlHost) {
      if (!global._postgresMissingConfigLogged) {
        global._postgresMissingConfigLogged = true;
        console.error(
          '[db] ERROR: DATABASE_URL is not defined (and SQL_HOST is unset). Set DATABASE_URL (or SQL_HOST, SQL_PORT, SQL_USER, SQL_PASSWORD, SQL_DB_NAME) in your environment variables to connect to PostgreSQL/Supabase. Database queries will fail fast instead of hanging.'
        );
      }

      const unconfiguredPool = new Pool({
        max: 10,
        connectionTimeoutMillis: 15000,
      });
      unconfiguredPool.query = (() => Promise.reject(createMissingConfigError())) as Pool['query'];
      unconfiguredPool.connect = (() =>
        Promise.reject(createMissingConfigError())) as Pool['connect'];
      global._postgresPool = unconfiguredPool;
      return global._postgresPool;
    }

    global._postgresPool = new Pool(
      databaseUrl
        ? {
            connectionString: databaseUrl,
            ...(ssl ? { ssl } : {}),
            max: 10,
            connectionTimeoutMillis: 15000,
          }
        : {
            host: sqlHost,
            port,
            user: process.env.SQL_USER,
            password: process.env.SQL_PASSWORD,
            database: process.env.SQL_DB_NAME,
            ...(ssl ? { ssl } : {}),
            max: 10,
            connectionTimeoutMillis: 15000,
          }
    );

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
