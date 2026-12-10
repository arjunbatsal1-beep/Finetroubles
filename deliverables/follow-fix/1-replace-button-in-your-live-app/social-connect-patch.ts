/* ============================================================================
 *  Finetroubles — optional idempotent server patch for
 *  app/api/social/route.ts  (POST /api/social?action=connect)
 * ----------------------------------------------------------------------------
 *  Your recovered live button calls:
 *      POST /api/social?action=connect
 *      { target_id: <number>, type: "follow" }
 *  on EVERY click (Follow and Unfollow look identical to the server), and the
 *  old client had no double-tap lock. The replacement FollowButton.tsx adds a
 *  lock and also sends:  expected_action: "follow" | "unfollow".
 *
 *  Paste `applyFollowConnect` below into your existing `action === "connect"`
 *  branch, passing the CURRENT logged-in user id that your route already
 *  resolves (your ft_token / Authorization / session logic stays untouched).
 *
 *  It uses raw SQL through your existing Drizzle `db` so it does not depend on
 *  your exact Drizzle schema file. It assumes the `follows` table created by
 *  database-unique-rule.sql (OPTION B). If you keep `social_connections`,
 *  adapt the table/column names in the two SQL statements (marked).
 * ==========================================================================*/

import { sql } from "drizzle-orm";
// Keep YOUR existing database import path, e.g.:
import { db } from "@/db";

export type ConnectBody = {
  target_id: number | string;
  type?: "follow" | "friend";
  /** Extra field sent by the replacement button. */
  expected_action?: "follow" | "unfollow";
};

export type FollowConnectResult = {
  ok: true;
  isFollowing: boolean;
  action: "followed" | "unfollowed" | "unchanged";
  duplicateBlocked: boolean;
  targetFollowersCount: number;
};

export class FollowConnectError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Idempotent, race-safe follow/unfollow transition.
 * - Transaction + per-pair PostgreSQL advisory lock serializes fast requests.
 * - INSERT ... ON CONFLICT DO NOTHING respects the UNIQUE(follower, target).
 * - expected_action makes double-taps safe: a repeated "follow" never flips
 *   the relationship back to unfollowed.
 * - Counts are recalculated from the source-of-truth rows.
 */
export async function applyFollowConnect(
  currentUserId: number | string,
  body: ConnectBody
): Promise<FollowConnectResult> {
  const followerId = currentUserId;
  const targetId = body?.target_id;

  if (targetId === undefined || targetId === null || targetId === "") {
    throw new FollowConnectError("target_id is required", 400);
  }
  if (String(followerId) === String(targetId)) {
    throw new FollowConnectError("You cannot follow yourself.", 400);
  }

  // If the caller did not send an intent (old app clients), behave as a
  // toggle against the current state. New FollowButton always sends intent.
  const expected =
    body.expected_action === "follow" || body.expected_action === "unfollow"
      ? body.expected_action
      : undefined;

  const lockKey = `ft-follow:${String(followerId)}->${String(targetId)}`;

  return db.transaction(async (tx) => {
    // Serialize simultaneous clicks for this exact pair inside Postgres.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`);

    const existing = await tx.execute(
      sql`SELECT id FROM follows
          WHERE follower_id = ${followerId} AND target_id = ${targetId}
          LIMIT 1`
    );
    const currentlyFollowing = (existing.rowCount ?? (existing as unknown[]).length) > 0;

    const shouldFollow = expected ? expected === "follow" : !currentlyFollowing;

    let action: FollowConnectResult["action"] = "unchanged";
    let duplicateBlocked = false;
    let isFollowing = currentlyFollowing;

    if (shouldFollow) {
      if (currentlyFollowing) {
        // Repeated/duplicate follow (e.g. fast double-tap) — keep the row.
        duplicateBlocked = true;
        action = "unchanged";
        isFollowing = true;
      } else {
        const inserted = await tx.execute(
          sql`INSERT INTO follows (follower_id, target_id)
              VALUES (${followerId}, ${targetId})
              ON CONFLICT (follower_id, target_id) DO NOTHING
              RETURNING id`
        );
        const insertedRows = (inserted as { rowCount?: number }).rowCount ?? 0;
        if (insertedRows > 0) {
          action = "followed";
          isFollowing = true;
        } else {
          // Lost a concurrent insert — the UNIQUE rule protected us.
          duplicateBlocked = true;
          action = "unchanged";
          isFollowing = true;
        }
      }
    } else {
      if (!currentlyFollowing) {
        duplicateBlocked = true;
        action = "unchanged";
        isFollowing = false;
      } else {
        const deleted = await tx.execute(
          sql`DELETE FROM follows
              WHERE follower_id = ${followerId} AND target_id = ${targetId}
              RETURNING id`
        );
        const deletedRows = (deleted as { rowCount?: number }).rowCount ?? 0;
        action = deletedRows > 0 ? "unfollowed" : "unchanged";
        isFollowing = false;
      }
    }

    const countResult = await tx.execute(
      sql`SELECT COUNT(*)::int AS count FROM follows WHERE target_id = ${targetId}`
    );
    const rows = (countResult as unknown as { rows?: Array<{ count: number }> }).rows;
    const targetFollowersCount = rows?.[0]?.count ?? 0;

    // Keep the denormalized users.followers_count in sync (your live profile
    // API returns user.followersCount). Remove this if you count on the fly.
    await tx.execute(
      sql`UPDATE users SET followers_count = ${targetFollowersCount} WHERE id = ${targetId}`
    );

    return {
      ok: true,
      isFollowing,
      action,
      duplicateBlocked,
      targetFollowersCount,
    };
  });
}

/* ----------------------------------------------------------------------------
 *  In your existing app/api/social/route.ts POST handler, wire it like this
 *  (pseudo-code around YOUR current auth/action routing):
 *
 *      import { applyFollowConnect } from "./social-connect-patch";
 *
 *      export async function POST(req: Request) {
 *        const { searchParams } = new URL(req.url);
 *        const action = searchParams.get("action");
 *        const body = await req.json().catch(() => ({}));
 *
 *        // ...your existing ft_token / Authorization auth -> currentUser...
 *        const me = await getCurrentUserFromYourAuth(req); // <- keep yours
 *        if (!me) return Response.json({ error: "Sign in required" }, { status: 401 });
 *
 *        if (action === "connect" && body.type === "follow") {
 *          const result = await applyFollowConnect(me.id, body);
 *          return Response.json(result);
 *        }
 *
 *        // ...your existing friend / friend_request / wall actions...
 *      }
 * -------------------------------------------------------------------------- */
