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

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Audit logging is optional — if the table is missing we still complete the follow. */
async function safeAudit(tx: DbTx, row: typeof followAuditLogs.$inferInsert) {
  try {
    await tx.insert(followAuditLogs).values(row);
  } catch {
    /* follow_audit_logs table not present — safe to ignore */
  }
}

/** Notifications are optional too. */
async function safeNotify(tx: DbTx, row: typeof notifications.$inferInsert) {
  try {
    await tx.insert(notifications).values(row);
  } catch {
    /* notifications table not present — safe to ignore */
  }
}

/**
 * Atomic Follow / Unfollow. Safe against fast double-taps and duplicate rows.
 *
 * 1. Rejects self-follows (also blocked by a CHECK constraint in Postgres).
 * 2. Takes a per-(follower, target) Postgres advisory lock, so two requests that
 *    arrive on the same millisecond are handled one after the other.
 * 3. Inserts with ON CONFLICT (follower_id, target_id) DO NOTHING, backed by a
 *    UNIQUE constraint, so a duplicate row can never be saved.
 * 4. `expectedAction` tells the server what the tap meant, so a second fast tap
 *    cannot accidentally undo the first one.
 * 5. Recounts follower / following numbers straight from the follows table.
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
    // Serialize every simultaneous operation for this exact (follower, target) pair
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
        isFollowing = true;
        await safeAudit(tx, {
          followerId,
          targetId,
          action: "BLOCKED_DUPLICATE",
          note: `Duplicate follow prevented via ${source}`,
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
          await safeAudit(tx, {
            followerId,
            targetId,
            action: "FOLLOWED",
            note: `Followed ${targetRow.displayName} via ${source}`,
          });
          await safeNotify(tx, {
            userId: targetId,
            actorId: followerId,
            kind: "follow",
            message: `${followerRow.displayName} started following you.`,
          });
        } else {
          duplicateBlocked = true;
          isFollowing = true;
          await safeAudit(tx, {
            followerId,
            targetId,
            action: "BLOCKED_DUPLICATE",
            note: `Blocked by UNIQUE(follower_id, target_id) via ${source}`,
          });
        }
      }
    } else {
      if (!currentlyFollowing) {
        duplicateBlocked = true;
        isFollowing = false;
        await safeAudit(tx, {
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
        await safeAudit(tx, {
          followerId,
          targetId,
          action: "UNFOLLOWED",
          note: `Unfollowed ${targetRow.displayName} via ${source}`,
        });
      }
    }

    // Recompute exact counters from the source-of-truth rows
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

    await tx.update(users).set({ followersCount: targetFollowersCount }).where(eq(users.id, targetId));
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
            : "No change";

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

/** Live health numbers for the follow system. Every query degrades safely. */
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

  let duplicatePairs = 0;
  try {
    const dupRes = await db.execute(sql`
      SELECT COUNT(*)::int AS dup_count
      FROM (
        SELECT follower_id, target_id
        FROM follows
        GROUP BY follower_id, target_id
        HAVING COUNT(*) > 1
      ) AS duplicate_pairs
    `);
    duplicatePairs = Number(
      (dupRes.rows[0] as { dup_count?: number } | undefined)?.dup_count ?? 0
    );
  } catch {
    duplicatePairs = 0;
  }

  let uniqueConstraintActive = false;
  let noSelfFollowActive = false;
  try {
    const constraintRes = await db.execute(sql`
      SELECT conname
      FROM pg_constraint
      WHERE conname IN ('follows_follower_target_unique', 'follows_no_self_follow')
    `);
    const names = (constraintRes.rows as Array<{ conname: string }>).map((r) => r.conname);
    uniqueConstraintActive = names.includes("follows_follower_target_unique");
    noSelfFollowActive = names.includes("follows_no_self_follow");
  } catch {
    /* constraint lookup unavailable — report as not verified */
  }

  let recentLogs: Array<{
    id: number;
    followerId: string;
    targetId: string;
    action: string;
    note: string;
    createdAt: string;
  }> = [];
  try {
    const logs = await db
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
    recentLogs = logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }));
  } catch {
    recentLogs = [];
  }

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
    duplicatePairs,
    uniqueConstraintActive,
    noSelfFollowActive,
    recentLogs: recentLogs.map((l) => ({
      ...l,
      followerName: byId.get(l.followerId)?.displayName ?? l.followerId,
      targetName: byId.get(l.targetId)?.displayName ?? l.targetId,
      targetHandle: byId.get(l.targetId)?.handle ?? l.targetId,
    })),
  };
}
