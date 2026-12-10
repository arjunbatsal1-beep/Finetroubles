import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { comments, posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const commentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty.").max(400),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in to comment." }, { status: 401 });
    }
    const { id: postId } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = commentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid comment." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(comments)
      .values({
        postId,
        authorId: viewer.id,
        content: parsed.data.content,
      })
      .returning();

    const countRes = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(comments)
      .where(eq(comments.postId, postId));
    const commentsCount = countRes[0]?.count ?? 0;

    await db.update(posts).set({ commentsCount }).where(eq(posts.id, postId));

    return NextResponse.json(
      {
        ok: true,
        commentsCount,
        comment: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          author: viewer,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/posts/[id]/comments error:", err);
    return NextResponse.json({ ok: false, error: "Could not add comment." }, { status: 500 });
  }
}
