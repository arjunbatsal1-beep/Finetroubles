import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  executeFollowMutation,
  FollowServiceError,
  getFollowIntegritySnapshot,
} from "@/lib/follow-service";

export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  targetId: z.string().trim().min(1, "targetId is required").max(120),
  expectedAction: z.enum(["follow", "unfollow"]).optional(),
  source: z.string().trim().max(40).optional(),
});

export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json(
        { ok: false, error: "Please sign in to follow members.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid follow request.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    const result = await executeFollowMutation({
      followerId: viewer.id,
      targetId: parsed.data.targetId,
      expectedAction: parsed.data.expectedAction,
      source: parsed.data.source ?? "button",
    });

    const snapshot = await getFollowIntegritySnapshot(viewer.id);

    return NextResponse.json({
      ok: true,
      ...result,
      totalFollowRows: snapshot.totalFollowRows,
      duplicatePairs: snapshot.duplicatePairs,
      uniqueConstraintActive: snapshot.uniqueConstraintActive,
      recentLogs: snapshot.recentLogs.slice(0, 12),
    });
  } catch (err) {
    if (err instanceof FollowServiceError) {
      return NextResponse.json(
        { ok: false, error: err.message, code: err.code },
        { status: err.status }
      );
    }
    console.error("POST /api/follows/toggle error:", err);
    return NextResponse.json(
      { ok: false, error: "Something went wrong saving your follow. Please try again." },
      { status: 500 }
    );
  }
}
