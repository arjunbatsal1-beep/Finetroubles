import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { createSession, hashPassword, setSessionCookies, toSafeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Name is too short").max(50),
  handle: z
    .string()
    .trim()
    .min(3, "Handle needs at least 3 letters")
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Use only letters, numbers, and underscores"),
  password: z.string().min(6, "Password needs at least 6 characters").max(100),
  location: z.string().trim().max(50).optional(),
});

const AVATARS = [
  "/images/avatar-alex.jpg",
  "/images/avatar-maya.jpg",
  "/images/avatar-marcus.jpg",
  "/images/avatar-priya.jpg",
  "/images/avatar-elena.jpg",
];

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your details." },
        { status: 400 }
      );
    }

    const handle = parsed.data.handle.toLowerCase();
    const exists = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.handle, handle))
      .limit(1);

    if (exists.length > 0) {
      return NextResponse.json({ ok: false, error: "That @handle is already taken." }, { status: 409 });
    }

    const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const avatarUrl = AVATARS[Math.floor(Math.random() * AVATARS.length)];

    const [created] = await db
      .insert(users)
      .values({
        id,
        handle,
        displayName: parsed.data.displayName,
        bio: "New member on Finetroubles.",
        avatarUrl,
        coverUrl: "/images/post-studio.jpg",
        isVerified: false,
        hasStorefront: false,
        role: "member",
        location: parsed.data.location || "Global",
        passwordHash: hashPassword(parsed.data.password),
      })
      .returning();

    const { token, expiresAt } = await createSession(created.id);
    await setSessionCookies(token, expiresAt);

    return NextResponse.json({ ok: true, user: toSafeUser(created) }, { status: 201 });
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json({ ok: false, error: "Could not create account." }, { status: 500 });
  }
}
