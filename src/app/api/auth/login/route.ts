import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { createSession, setSessionCookies, toSafeUser, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  handle: z.string().trim().min(2).max(40),
  password: z.string().min(1).max(100).optional(),
  demoQuickSwitch: z.boolean().optional(),
});

const DEMO_HANDLES = new Set(["alexrivera", "mayaceramics", "marcusgoods", "priyamod", "elenafilm"]);

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Enter a valid @handle." }, { status: 400 });
    }

    const cleanHandle = parsed.data.handle.replace(/^@/, "").toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.handle, cleanHandle))
      .limit(1);

    const found = rows[0];
    if (!found || found.role === "bot") {
      return NextResponse.json({ ok: false, error: "Account not found." }, { status: 401 });
    }

    const allowedQuickSwitch = Boolean(parsed.data.demoQuickSwitch && DEMO_HANDLES.has(cleanHandle));
    if (!allowedQuickSwitch) {
      if (!parsed.data.password || !verifyPassword(parsed.data.password, found.passwordHash)) {
        return NextResponse.json({ ok: false, error: "Wrong handle or password." }, { status: 401 });
      }
    }

    const { token, expiresAt } = await createSession(found.id);
    await setSessionCookies(token, expiresAt);

    return NextResponse.json({ ok: true, user: toSafeUser(found) });
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ ok: false, error: "Could not sign in." }, { status: 500 });
  }
}
