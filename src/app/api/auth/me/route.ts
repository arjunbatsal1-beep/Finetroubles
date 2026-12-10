import { NextResponse } from "next/server";
import { asc, ne } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, toSafeUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureSeeded();
    const user = await getCurrentUser();
    const accounts = await db
      .select()
      .from(users)
      .where(ne(users.role, "bot"))
      .orderBy(asc(users.createdAt));

    return NextResponse.json({
      ok: true,
      user,
      switchableAccounts: accounts.map(toSafeUser),
    });
  } catch (err) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ ok: false, error: "Failed to check session." }, { status: 500 });
  }
}
