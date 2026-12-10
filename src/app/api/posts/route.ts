import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/db/seed";

export const dynamic = "force-dynamic";

const createPostSchema = z.object({
  content: z.string().trim().min(1, "Write something before posting.").max(1000),
  mediaUrl: z.string().trim().max(300).optional().nullable(),
  mediaType: z.enum(["image", "reel"]).optional().nullable(),
  groupName: z.string().trim().max(60).optional().nullable(),
  listingPriceUsd: z.number().min(0).max(50000).optional().nullable(),
});

const ALLOWED_LOCAL_MEDIA = new Set([
  "/images/post-ceramics.jpg",
  "/images/post-studio.jpg",
  "/images/post-jacket.jpg",
  "/images/post-coffee.jpg",
  "/images/post-camera.jpg",
]);

export async function GET() {
  await ensureSeeded();
  const rows = await db.select().from(posts).orderBy(desc(posts.createdAt)).limit(50);
  return NextResponse.json({ ok: true, posts: rows });
}

export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in to post." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid post." },
        { status: 400 }
      );
    }

    let safeMediaUrl: string | null = null;
    if (parsed.data.mediaUrl) {
      if (
        ALLOWED_LOCAL_MEDIA.has(parsed.data.mediaUrl) ||
        /^https:\/\/[^\s]+$/.test(parsed.data.mediaUrl)
      ) {
        safeMediaUrl = parsed.data.mediaUrl;
      }
    }

    const listingPriceCents =
      typeof parsed.data.listingPriceUsd === "number" && parsed.data.listingPriceUsd > 0
        ? Math.round(parsed.data.listingPriceUsd * 100)
        : null;

    const [created] = await db
      .insert(posts)
      .values({
        id: `post-${crypto.randomUUID().slice(0, 8)}`,
        authorId: viewer.id,
        content: parsed.data.content,
        mediaUrl: safeMediaUrl,
        mediaType: safeMediaUrl ? parsed.data.mediaType ?? "image" : null,
        groupName: parsed.data.groupName || null,
        listingPriceCents,
      })
      .returning();

    return NextResponse.json(
      {
        ok: true,
        post: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          author: viewer,
          viewerReaction: null,
          comments: [],
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/posts error:", err);
    return NextResponse.json({ ok: false, error: "Could not publish post." }, { status: 500 });
  }
}
