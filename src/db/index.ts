import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { resolvePooledDatabaseUrl, sslOptionsFor } from "./neon-env";

const databaseUrl = resolvePooledDatabaseUrl();

if (!databaseUrl) {
  throw new Error("No database connection string found (DATABASE_URL).");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

/**
 * One pool per server instance, reused across requests.
 * Neon recommends node-postgres (`pg`) for Next.js on Vercel; the pooled
 * endpoint (`-pooler`) is used here, migrations use the direct endpoint.
 */
export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    ssl: sslOptionsFor(databaseUrl),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

// Vercel Fluid compute: let the runtime reuse the pool across invocations.
if (process.env.VERCEL) {
  import("@vercel/functions")
    .then(({ attachDatabasePool }) => attachDatabasePool(pool))
    .catch(() => {
      /* not running on Vercel Fluid compute */
    });
}

export const db = drizzle(pool, { schema });
