import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getFollowIntegritySnapshot } from "@/lib/follow-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const snapshot = await getFollowIntegritySnapshot(user?.id ?? null);
    return NextResponse.json({
      ok: true,
      viewerId: user?.id ?? null,
      ...snapshot,
    });
  } catch (err) {
    console.error("GET /api/follows error:", err);
    return NextResponse.json({ ok: false, error: "Could not load follow status." }, { status: 500 });
  }
}
