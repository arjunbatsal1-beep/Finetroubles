import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { postReactions, posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const reactSchema = z.object({
  type: z.enum(["like", "love", "fire"]).default("like"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in to react." }, { status: 401 });
    }
    const { id: postId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = reactSchema.safeParse(body);
    const reactionType = parsed.success ? parsed.data.type : "like";

    const result = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(postReactions)
        .where(and(eq(postReactions.postId, postId), eq(postReactions.userId, viewer.id)))
        .limit(1);

      let viewerReaction: string | null = reactionType;
      if (existing[0]) {
        if (existing[0].type === reactionType) {
          await tx
            .delete(postReactions)
            .where(and(eq(postReactions.postId, postId), eq(postReactions.userId, viewer.id)));
          viewerReaction = null;
        } else {
          await tx
            .update(postReactions)
            .set({ type: reactionType })
            .where(and(eq(postReactions.postId, postId), eq(postReactions.userId, viewer.id)));
        }
      } else {
        await tx
          .insert(postReactions)
          .values({ postId, userId: viewer.id, type: reactionType })
          .onConflictDoNothing();
      }

      const countRes = await tx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(postReactions)
        .where(eq(postReactions.postId, postId));
      const reactionsCount = countRes[0]?.count ?? 0;

      await tx.update(posts).set({ reactionsCount }).where(eq(posts.id, postId));
      return { viewerReaction, reactionsCount };
    });

    return NextResponse.json({ ok: true, postId, ...result });
  } catch (err) {
    console.error("POST /api/posts/[id]/react error:", err);
    return NextResponse.json({ ok: false, error: "Could not save reaction." }, { status: 500 });
  }
}
