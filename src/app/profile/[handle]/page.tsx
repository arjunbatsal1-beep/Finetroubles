import React from "react";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  comments,
  marketplaceListings,
  postReactions,
  posts,
  users,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getCurrentUser, toSafeUser } from "@/lib/auth";
import { getFollowIntegritySnapshot } from "@/lib/follow-service";
import { ProfileView } from "@/components/ProfileView";

export const dynamic = "force-dynamic";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  await ensureSeeded();
  const { handle } = await params;
  const cleanHandle = decodeURIComponent(handle).replace(/^@/, "").toLowerCase();

  const profileRows = await db
    .select()
    .from(users)
    .where(eq(users.handle, cleanHandle))
    .limit(1);

  if (!profileRows[0]) {
    notFound();
  }

  const profile = toSafeUser(profileRows[0]);
  const viewer = await getCurrentUser();

  const [allUsers, authorPosts, authorListings, allComments, integrity] = await Promise.all([
    db.select().from(users),
    db.select().from(posts).where(eq(posts.authorId, profile.id)).orderBy(desc(posts.createdAt)),
    db
      .select()
      .from(marketplaceListings)
      .where(eq(marketplaceListings.sellerId, profile.id))
      .orderBy(desc(marketplaceListings.createdAt)),
    db.select().from(comments).orderBy(asc(comments.createdAt)),
    getFollowIntegritySnapshot(viewer?.id ?? null),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, toSafeUser(u)]));
  const viewerReactions = viewer
    ? await db.select().from(postReactions).where(eq(postReactions.userId, viewer.id))
    : [];
  const reactionMap = new Map(viewerReactions.map((r) => [r.postId, r.type]));

  return (
    <ProfileView
      profile={profile}
      viewer={viewer}
      initialPosts={authorPosts.map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
        author: profile,
        viewerReaction: reactionMap.get(p.id) ?? null,
        comments: allComments
          .filter((c) => c.postId === p.id && userMap.has(c.authorId))
          .map((c) => ({
            ...c,
            createdAt: c.createdAt.toISOString(),
            author: userMap.get(c.authorId)!,
          })),
      }))}
      listings={authorListings.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
        seller: profile,
      }))}
      initialFollowingIds={integrity.followingIds}
      initialCounts={integrity.counts}
      initialIntegrity={{
        totalFollowRows: integrity.totalFollowRows,
        duplicatePairs: integrity.duplicatePairs,
        uniqueConstraintActive: integrity.uniqueConstraintActive,
        noSelfFollowActive: integrity.noSelfFollowActive,
        recentLogs: integrity.recentLogs,
      }}
    />
  );
}
