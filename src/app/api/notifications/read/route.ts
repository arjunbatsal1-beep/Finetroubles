import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: true });
    }
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, viewer.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/notifications/read error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
