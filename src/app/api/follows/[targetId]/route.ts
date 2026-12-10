import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { follows, users } from "@/db/schema";
import { getCurrentUser, toSafeUser } from "@/lib/auth";
import { executeFollowMutation, FollowServiceError } from "@/lib/follow-service";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ targetId: string }> }
) {
  try {
    await ensureSeeded();
    const { targetId } = await context.params;
    const targetRows = await db
      .select()
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);

    if (!targetRows[0]) {
      return NextResponse.json({ ok: false, error: "Member not found." }, { status: 404 });
    }

    const followersRows = await db
      .select({ user: users, followedAt: follows.createdAt })
      .from(follows)
      .innerJoin(users, eq(follows.followerId, users.id))
      .where(eq(follows.targetId, targetId))
      .orderBy(desc(follows.createdAt));

    const followingRows = await db
      .select({ user: users, followedAt: follows.createdAt })
      .from(follows)
      .innerJoin(users, eq(follows.targetId, users.id))
      .where(eq(follows.followerId, targetId))
      .orderBy(desc(follows.createdAt));

    return NextResponse.json({
      ok: true,
      user: toSafeUser(targetRows[0]),
      followers: followersRows.map((r) => ({
        ...toSafeUser(r.user),
        followedAt: r.followedAt.toISOString(),
      })),
      following: followingRows.map((r) => ({
        ...toSafeUser(r.user),
        followedAt: r.followedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/follows/[targetId] error:", err);
    return NextResponse.json({ ok: false, error: "Could not load follow lists." }, { status: 500 });
  }
}

export async function PUT(
  _req: Request,
  context: { params: Promise<{ targetId: string }> }
) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }
    const { targetId } = await context.params;
    const result = await executeFollowMutation({
      followerId: viewer.id,
      targetId,
      expectedAction: "follow",
      source: "api-put",
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof FollowServiceError) {
      return NextResponse.json({ ok: false, error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ ok: false, error: "Failed to follow member." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ targetId: string }> }
) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }
    const { targetId } = await context.params;
    const result = await executeFollowMutation({
      followerId: viewer.id,
      targetId,
      expectedAction: "unfollow",
      source: "api-delete",
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof FollowServiceError) {
      return NextResponse.json({ ok: false, error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ ok: false, error: "Failed to unfollow member." }, { status: 500 });
  }
}
