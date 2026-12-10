/**
 * Neon connection resolution.
 *
 * The Neon CLI (`neon deploy`) writes the provisioned service credentials into
 * `.env.local` (or `.env`). We accept the usual names so the wiring keeps
 * working whichever name the CLI writes.
 *
 * - Pooled connection  -> web app runtime (Neon skill: "Web applications, serverless functions")
 * - Direct connection  -> schema migrations (Neon skill: "Schema migrations")
 */

const POOLED_KEYS = [
  "DATABASE_URL",
  "PGDATABASE_URL",
  "POSTGRES_URL",
  "NEON_DATABASE_URL",
];

const DIRECT_KEYS = [
  "DATABASE_URL_UNPOOLED",
  "PGDATABASE_URL_UNPOOLED",
  "POSTGRES_URL_UNPOOLED",
  "NEON_DIRECT_URL",
];

const LOCAL_FALLBACK = "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

export function resolvePooledDatabaseUrl(): string {
  for (const key of POOLED_KEYS) {
    const value = process.env[key];
    if (value && value.trim().length > 0) return value.trim();
  }
  return LOCAL_FALLBACK;
}

export function resolveDirectDatabaseUrl(): string {
  for (const key of DIRECT_KEYS) {
    const value = process.env[key];
    if (value && value.trim().length > 0) return value.trim();
  }
  // Fall back to the pooled string with Neon's "-pooler" hostname removed.
  return resolvePooledDatabaseUrl().replace("-pooler", "");
}

export function isLocalDatabase(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "127.0.0.1" || host === "localhost" || host === "::1";
  } catch {
    return false;
  }
}

/** Neon endpoints are only reachable over TLS; keep the local sandbox Postgres plain. */
export function sslOptionsFor(url: string): { rejectUnauthorized: boolean } | undefined {
  if (isLocalDatabase(url)) return undefined;
  if (url.includes("sslmode=")) return undefined; // libpq reads it from the URL
  return { rejectUnauthorized: false };
}
