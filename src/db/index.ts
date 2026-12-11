import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

// Neon/cloud Postgres hosts are remote and require TLS; the local sandbox
// Postgres (127.0.0.1 / localhost) keeps a plain socket. Per the installed
// Neon agent skill, this Next.js runtime keeps node-postgres (`pg`) + Drizzle
// and connects to the POOLED (-pooler) DATABASE_URL for web/request traffic;
// migrations use the direct DATABASE_URL_UNPOOLED string separately.
const isRemoteDatabase = !/(^|@)(127\.0\.0\.1|localhost)([:/]|$)/.test(databaseUrl);

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 10,
    connectionTimeoutMillis: 15_000,
    idleTimeoutMillis: 30_000,
    ssl: isRemoteDatabase ? { rejectUnauthorized: false } : undefined,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool, { schema });
