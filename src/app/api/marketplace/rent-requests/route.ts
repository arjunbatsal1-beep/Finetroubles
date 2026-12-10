import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { listSpaceRentRequests, markRentRequestStatus } from "@/lib/marketplace-admin";

export const dynamic = "force-dynamic";

/** Admin panel: all space rental requests. */
export async function GET() {
  try {
    const viewer = await getCurrentUser();
    if (!viewer || (viewer.role !== "admin" && viewer.role !== "moderator")) {
      return NextResponse.json({ ok: false, error: "Admins only." }, { status: 403 });
    }
    const requests = await listSpaceRentRequests();
    return NextResponse.json({ ok: true, requests });
  } catch (err) {
    console.error("GET /api/marketplace/rent-requests error:", err);
    return NextResponse.json({ ok: false, error: "Could not load requests." }, { status: 500 });
  }
}

const statusSchema = z.object({
  id: z.number().int(),
  status: z.enum(["approved", "paid", "rejected"]),
});

export async function PATCH(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer || (viewer.role !== "admin" && viewer.role !== "moderator")) {
      return NextResponse.json({ ok: false, error: "Admins only." }, { status: 403 });
    }
    const parsed = statusSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
    }
    const result = await markRentRequestStatus(parsed.data.id, parsed.data.status);
    return NextResponse.json({ ok: true, id: result.id, status: result.status });
  } catch (err) {
    console.error("PATCH /api/marketplace/rent-requests error:", err);
    return NextResponse.json({ ok: false, error: "Could not update request." }, { status: 500 });
  }
}
