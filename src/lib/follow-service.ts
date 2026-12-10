import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { followAuditLogs, follows, notifications, users } from "@/db/schema";

export type ExpectedFollowAction = "follow" | "unfollow";

export type FollowMutationResult = {
  followerId: string;
  targetId: string;
  isFollowing: boolean;
  action: "followed" | "unfollowed" | "unchanged";
  duplicateBlocked: boolean;
  targetFollowersCount: number;
  viewerFollowingCount: number;
  message: string;
};

export class FollowServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Atomic, race-condition-proof Follow / Unfollow transition.
 * - Rejects self-follows before hitting the DB CHECK constraint (and logs it).
 * - Acquires a per-(follower, target) PostgreSQL transaction advisory lock so concurrent
 *   requests on the exact same millisecond are serialized cleanly inside Postgres.
 * - Uses ON CONFLICT (follower_id, target_id) DO NOTHING backed by UNIQUE constraint.
 * - Supports explicit expectedAction ('follow' | 'unfollow') so duplicate fast double-taps
 *   never accidentally flip a user right back to unfollowed.
 * - Recomputes exact follower/following counters directly from COUNT(*) so counts never drift.
 */
export async function executeFollowMutation(params: {
  followerId: string;
  targetId: string;
  expectedAction?: ExpectedFollowAction;
  source?: string;
}): Promise<FollowMutationResult> {
  const { followerId, targetId, expectedAction, source = "button" } = params;

  if (!followerId || !targetId) {
    throw new FollowServiceError("Both follower and target user are required.", 400, "INVALID_IDS");
  }

  if (followerId === targetId) {
    await db
      .insert(followAuditLogs)
      .values({
        followerId,
        targetId,
        action: "BLOCKED_SELF",
        note: `Blocked self-follow attempt via ${source}`,
      })
      .catch(() => {});
    throw new FollowServiceError("You cannot follow yourself.", 400, "SELF_FOLLOW");
  }

  const pairRows = await db
    .select({ id: users.id, displayName: users.displayName })
    .from(users)
    .where(sql`${users.id} IN (${followerId}, ${targetId})`);

  const followerRow = pairRows.find((u) => u.id === followerId);
  const targetRow = pairRows.find((u) => u.id === targetId);

  if (!followerRow) {
    throw new FollowServiceError("Signed-in user account was not found.", 401, "ACTOR_NOT_FOUND");
  }
  if (!targetRow) {
    throw new FollowServiceError("That member does not exist.", 404, "TARGET_NOT_FOUND");
  }

  const lockKey = `follow:${followerId}->${targetId}`;

  return db.transaction(async (tx) => {
    // Serialize all simultaneous operations for this exact (follower, target) pair
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`);

    const existing = await tx
      .select({ id: follows.id })
      .from(follows)
      .where(and(eq(follows.followerId, followerId), eq(follows.targetId, targetId)))
      .limit(1);

    const currentlyFollowing = existing.length > 0;
    const desiredFollow =
      expectedAction === "follow"
        ? true
        : expectedAction === "unfollow"
          ? false
          : !currentlyFollowing;

    let action: "followed" | "unfollowed" | "unchanged" = "unchanged";
    let duplicateBlocked = false;
    let isFollowing = currentlyFollowing;

    if (desiredFollow) {
      if (currentlyFollowing) {
        duplicateBlocked = true;
        action = "unchanged";
        isFollowing = true;
        await tx.insert(followAuditLogs).values({
          followerId,
          targetId,
          action: "BLOCKED_DUPLICATE",
          note: `Duplicate follow prevented via ${source} (unique rule active)`,
        });
      } else {
        const inserted = await tx
          .insert(follows)
          .values({ followerId, targetId })
          .onConflictDoNothing({ target: [follows.followerId, follows.targetId] })
          .returning({ id: follows.id });

        if (inserted.length > 0) {
          action = "followed";
          isFollowing = true;
          await tx.insert(followAuditLogs).values({
            followerId,
            targetId,
            action: "FOLLOWED",
            note: `Followed ${targetRow.displayName} via ${source}`,
          });
          await tx.insert(notifications).values({
            userId: targetId,
            actorId: followerId,
            kind: "follow",
            message: `${followerRow.displayName} started following you.`,
          });
        } else {
          duplicateBlocked = true;
          action = "unchanged";
          isFollowing = true;
          await tx.insert(followAuditLogs).values({
            followerId,
            targetId,
            action: "BLOCKED_DUPLICATE",
            note: `Conflict blocked by UNIQUE(follower_id, target_id) via ${source}`,
          });
        }
      }
    } else {
      if (!currentlyFollowing) {
        duplicateBlocked = true;
        action = "unchanged";
        isFollowing = false;
        await tx.insert(followAuditLogs).values({
          followerId,
          targetId,
          action: "BLOCKED_DUPLICATE",
          note: `Duplicate unfollow ignored via ${source}`,
        });
      } else {
        const deleted = await tx
          .delete(follows)
          .where(and(eq(follows.followerId, followerId), eq(follows.targetId, targetId)))
          .returning({ id: follows.id });

        action = deleted.length > 0 ? "unfollowed" : "unchanged";
        isFollowing = false;
        await tx.insert(followAuditLogs).values({
          followerId,
          targetId,
          action: "UNFOLLOWED",
          note: `Unfollowed ${targetRow.displayName} via ${source}`,
        });
      }
    }

    // Recompute exact counts directly from source-of-truth rows so counters can never drift
    const targetCountRes = await tx
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(follows)
      .where(eq(follows.targetId, targetId));
    const viewerCountRes = await tx
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(follows)
      .where(eq(follows.followerId, followerId));

    const targetFollowersCount = targetCountRes[0]?.count ?? 0;
    const viewerFollowingCount = viewerCountRes[0]?.count ?? 0;

    await tx
      .update(users)
      .set({ followersCount: targetFollowersCount })
      .where(eq(users.id, targetId));

    await tx
      .update(users)
      .set({ followingCount: viewerFollowingCount })
      .where(eq(users.id, followerId));

    const message =
      action === "followed"
        ? `Following ${targetRow.displayName}`
        : action === "unfollowed"
          ? `Unfollowed ${targetRow.displayName}`
          : duplicateBlocked
            ? `Extra tap blocked — already ${isFollowing ? "following" : "not following"} ${targetRow.displayName}`
            : `No change`;

    return {
      followerId,
      targetId,
      isFollowing,
      action,
      duplicateBlocked,
      targetFollowersCount,
      viewerFollowingCount,
      message,
    };
  });
}

export async function getFollowIntegritySnapshot(viewerId: string | null) {
  const followingRows = viewerId
    ? await db
        .select({ targetId: follows.targetId })
        .from(follows)
        .where(eq(follows.followerId, viewerId))
    : [];

  const allUsers = await db
    .select({
      id: users.id,
      followersCount: users.followersCount,
      followingCount: users.followingCount,
    })
    .from(users);

  const counts: Record<string, { followersCount: number; followingCount: number }> = {};
  for (const row of allUsers) {
    counts[row.id] = {
      followersCount: row.followersCount,
      followingCount: row.followingCount,
    };
  }

  const totalRes = await db.select({ count: sql<number>`COUNT(*)::int` }).from(follows);
  const dupRes = await db.execute(sql`
    SELECT COUNT(*)::int AS dup_count
    FROM (
      SELECT follower_id, target_id
      FROM follows
      GROUP BY follower_id, target_id
      HAVING COUNT(*) > 1
    ) AS duplicate_pairs
  `);
  const constraintRes = await db.execute(sql`
    SELECT conname
    FROM pg_constraint
    WHERE conname IN ('follows_follower_target_unique', 'follows_no_self_follow')
  `);

  const constraintNames = (constraintRes.rows as Array<{ conname: string }>).map((r) => r.conname);

  const recentLogs = await db
    .select({
      id: followAuditLogs.id,
      followerId: followAuditLogs.followerId,
      targetId: followAuditLogs.targetId,
      action: followAuditLogs.action,
      note: followAuditLogs.note,
      createdAt: followAuditLogs.createdAt,
    })
    .from(followAuditLogs)
    .orderBy(desc(followAuditLogs.createdAt), desc(followAuditLogs.id))
    .limit(20);

  const userLookup = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      handle: users.handle,
      avatarUrl: users.avatarUrl,
    })
    .from(users);
  const byId = new Map(userLookup.map((u) => [u.id, u]));

  return {
    followingIds: followingRows.map((r) => r.targetId),
    counts,
    totalFollowRows: totalRes[0]?.count ?? 0,
    duplicatePairs: Number((dupRes.rows[0] as { dup_count?: number } | undefined)?.dup_count ?? 0),
    uniqueConstraintActive: constraintNames.includes("follows_follower_target_unique"),
    noSelfFollowActive: constraintNames.includes("follows_no_self_follow"),
    recentLogs: recentLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
      followerName: byId.get(l.followerId)?.displayName ?? l.followerId,
      targetName: byId.get(l.targetId)?.displayName ?? l.targetId,
      targetHandle: byId.get(l.targetId)?.handle ?? l.targetId,
    })),
  };
}
