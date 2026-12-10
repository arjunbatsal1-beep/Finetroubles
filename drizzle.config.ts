import { defineConfig } from "drizzle-kit";
import { resolveDirectDatabaseUrl } from "./src/db/neon-env";

/**
 * Migrations run on the DIRECT (non-pooled) Neon endpoint.
 * `neon connection-string` returns the direct string by default; the hostname
 * must not contain the "-pooler" suffix.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: resolveDirectDatabaseUrl(),
  },
});
