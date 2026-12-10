import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";

export const SESSION_COOKIE_NAME = "ft_session";
export const LOGGED_OUT_COOKIE_NAME = "ft_logged_out";
export const DEFAULT_DEMO_USER_ID = "usr-alex";

export type SafeUser = {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  isVerified: boolean;
  hasStorefront: boolean;
  role: string;
  location: string;
  followersCount: number;
  followingCount: number;
  preferredCurrency: string;
  preferredLocale: string;
  preferredTheme: string;
  createdAt: string;
};

export function toSafeUser(u: typeof users.$inferSelect): SafeUser {
  return {
    id: u.id,
    handle: u.handle,
    displayName: u.displayName,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    coverUrl: u.coverUrl,
    isVerified: u.isVerified,
    hasStorefront: u.hasStorefront,
    role: u.role,
    location: u.location,
    followersCount: u.followersCount,
    followingCount: u.followingCount,
    preferredCurrency: u.preferredCurrency,
    preferredLocale: u.preferredLocale,
    preferredTheme: u.preferredTheme,
    createdAt: u.createdAt.toISOString(),
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, "hex");
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const id = `ses-${crypto.randomUUID()}`;

  await db.insert(sessions).values({
    id,
    tokenHash,
    userId,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function setSessionCookies(token: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  cookieStore.delete(LOGGED_OUT_COOKIE_NAME);
}

export async function clearSessionCookies() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(rawToken)));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.set(LOGGED_OUT_COOKIE_NAME, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

/**
 * Resolves the signed-in member from the HTTP-only session cookie.
 * On a clean first visit (neither session cookie nor logged-out flag set),
 * defaults cleanly to the seeded member Alex Rivera so Follow works right away
 * without a blocking gate while still allowing full login, registration, switching, and sign-out.
 */
export async function getCurrentUser(): Promise<SafeUser | null> {
  await ensureSeeded();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const rows = await db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows[0]?.user) {
      return toSafeUser(rows[0].user);
    }
  }

  const explicitlyLoggedOut = cookieStore.get(LOGGED_OUT_COOKIE_NAME)?.value === "1";
  if (explicitlyLoggedOut) {
    return null;
  }

  const fallback = await db
    .select()
    .from(users)
    .where(eq(users.id, DEFAULT_DEMO_USER_ID))
    .limit(1);

  return fallback[0] ? toSafeUser(fallback[0]) : null;
}
