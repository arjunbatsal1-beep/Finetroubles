import { asc, desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import {
  comments,
  donationsAndGifts,
  groupMembers,
  groups,
  marketplaceListings,
  messages,
  notifications,
  postReactions,
  posts,
  storefrontSubscriptions,
  stories,
  users,
} from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { getCurrentUser, SafeUser, toSafeUser } from "@/lib/auth";
import { getFollowIntegritySnapshot } from "@/lib/follow-service";

export type PostCommentDTO = {
  id: number;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
  author: SafeUser;
};

export type PostDTO = {
  id: string;
  authorId: string;
  content: string;
  mediaUrl: string | null;
  mediaType: string | null;
  groupName: string | null;
  listingPriceCents: number | null;
  reactionsCount: number;
  commentsCount: number;
  createdAt: string;
  author: SafeUser;
  viewerReaction: string | null;
  comments: PostCommentDTO[];
};

export type StoryDTO = {
  id: string;
  authorId: string;
  mediaUrl: string;
  caption: string;
  accentColor: string;
  createdAt: string;
  author: SafeUser;
};

export type ListingDTO = {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceCents: number;
  category: string;
  imageUrl: string;
  status: string;
  createdAt: string;
  seller: SafeUser;
};

export type GroupDTO = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  coverUrl: string;
  membersCount: number;
  isJoined: boolean;
};

export type MessageDTO = {
  id: number;
  senderId: string;
  receiverId: string;
  content: string;
  messageType: string;
  createdAt: string;
};

export type GiftDTO = {
  id: number;
  senderId: string;
  recipientId: string;
  kind: string;
  amountCents: number;
  note: string;
  createdAt: string;
  senderName: string;
  recipientName: string;
};

export type NotificationDTO = {
  id: number;
  userId: string;
  actorId: string;
  kind: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  actorAvatar: string;
  actorName: string;
};

export type SubscriptionDTO = {
  status: string;
  planName: string;
  monthlyPriceCents: number;
  renewsAt: string;
} | null;

export type FollowAuditLogDTO = {
  id: number;
  followerId: string;
  targetId: string;
  action: string;
  note: string;
  createdAt: string;
  followerName: string;
  targetName: string;
  targetHandle: string;
};

export type BootstrapPayload = {
  viewer: SafeUser | null;
  members: SafeUser[];
  stories: StoryDTO[];
  posts: PostDTO[];
  listings: ListingDTO[];
  groups: GroupDTO[];
  messages: MessageDTO[];
  gifts: GiftDTO[];
  notifications: NotificationDTO[];
  subscription: SubscriptionDTO;
  followIntegrity: {
    followingIds: string[];
    counts: Record<string, { followersCount: number; followingCount: number }>;
    totalFollowRows: number;
    duplicatePairs: number;
    uniqueConstraintActive: boolean;
    noSelfFollowActive: boolean;
    recentLogs: FollowAuditLogDTO[];
  };
};

export async function loadBootstrapData(): Promise<BootstrapPayload> {
  await ensureSeeded();
  const viewer = await getCurrentUser();

  const [
    allUserRows,
    allStoryRows,
    allPostRows,
    allCommentRows,
    allListingRows,
    allGroupRows,
    allGiftRows,
    followIntegrity,
  ] = await Promise.all([
    db.select().from(users).orderBy(asc(users.createdAt)),
    db.select().from(stories).orderBy(desc(stories.createdAt)),
    db.select().from(posts).orderBy(desc(posts.createdAt)),
    db.select().from(comments).orderBy(asc(comments.createdAt)),
    db.select().from(marketplaceListings).orderBy(desc(marketplaceListings.createdAt)),
    db.select().from(groups).orderBy(asc(groups.name)),
    db.select().from(donationsAndGifts).orderBy(desc(donationsAndGifts.createdAt)).limit(20),
    getFollowIntegritySnapshot(viewer?.id ?? null),
  ]);

  const members = allUserRows.map(toSafeUser);
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const fallbackUser = members[0];

  const viewerReactions = viewer
    ? await db.select().from(postReactions).where(eq(postReactions.userId, viewer.id))
    : [];
  const reactionMap = new Map(viewerReactions.map((r) => [r.postId, r.type]));

  const viewerGroupRows = viewer
    ? await db.select().from(groupMembers).where(eq(groupMembers.userId, viewer.id))
    : [];
  const joinedSet = new Set(viewerGroupRows.map((g) => g.groupId));

  const messageRows = viewer
    ? await db
        .select()
        .from(messages)
        .where(or(eq(messages.senderId, viewer.id), eq(messages.receiverId, viewer.id)))
        .orderBy(asc(messages.createdAt), asc(messages.id))
    : [];

  const notifRows = viewer
    ? await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, viewer.id))
        .orderBy(desc(notifications.createdAt))
        .limit(15)
    : [];

  const subRows = viewer
    ? await db
        .select()
        .from(storefrontSubscriptions)
        .where(eq(storefrontSubscriptions.userId, viewer.id))
        .limit(1)
    : [];

  const commentsByPost = new Map<string, PostCommentDTO[]>();
  for (const c of allCommentRows) {
    const author = memberMap.get(c.authorId) ?? fallbackUser;
    if (!author) continue;
    const list = commentsByPost.get(c.postId) ?? [];
    list.push({
      id: c.id,
      postId: c.postId,
      authorId: c.authorId,
      content: c.content,
      createdAt: c.createdAt.toISOString(),
      author,
    });
    commentsByPost.set(c.postId, list);
  }

  return {
    viewer,
    members,
    stories: allStoryRows
      .filter((s) => memberMap.has(s.authorId))
      .map((s) => ({
        id: s.id,
        authorId: s.authorId,
        mediaUrl: s.mediaUrl,
        caption: s.caption,
        accentColor: s.accentColor,
        createdAt: s.createdAt.toISOString(),
        author: memberMap.get(s.authorId)!,
      })),
    posts: allPostRows
      .filter((p) => memberMap.has(p.authorId))
      .map((p) => ({
        id: p.id,
        authorId: p.authorId,
        content: p.content,
        mediaUrl: p.mediaUrl,
        mediaType: p.mediaType,
        groupName: p.groupName,
        listingPriceCents: p.listingPriceCents,
        reactionsCount: p.reactionsCount,
        commentsCount: p.commentsCount,
        createdAt: p.createdAt.toISOString(),
        author: memberMap.get(p.authorId)!,
        viewerReaction: reactionMap.get(p.id) ?? null,
        comments: commentsByPost.get(p.id) ?? [],
      })),
    listings: allListingRows
      .filter((l) => memberMap.has(l.sellerId))
      .map((l) => ({
        id: l.id,
        sellerId: l.sellerId,
        title: l.title,
        description: l.description,
        priceCents: l.priceCents,
        category: l.category,
        imageUrl: l.imageUrl,
        status: l.status,
        createdAt: l.createdAt.toISOString(),
        seller: memberMap.get(l.sellerId)!,
      })),
    groups: allGroupRows.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      category: g.category,
      coverUrl: g.coverUrl,
      membersCount: g.membersCount,
      isJoined: joinedSet.has(g.id),
    })),
    messages: messageRows.map((m) => ({
      id: m.id,
      senderId: m.senderId,
      receiverId: m.receiverId,
      content: m.content,
      messageType: m.messageType,
      createdAt: m.createdAt.toISOString(),
    })),
    gifts: allGiftRows.map((g) => ({
      id: g.id,
      senderId: g.senderId,
      recipientId: g.recipientId,
      kind: g.kind,
      amountCents: g.amountCents,
      note: g.note,
      createdAt: g.createdAt.toISOString(),
      senderName: memberMap.get(g.senderId)?.displayName ?? "Member",
      recipientName: memberMap.get(g.recipientId)?.displayName ?? "Member",
    })),
    notifications: notifRows.map((n) => ({
      id: n.id,
      userId: n.userId,
      actorId: n.actorId,
      kind: n.kind,
      message: n.message,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
      actorAvatar: memberMap.get(n.actorId)?.avatarUrl ?? "/images/avatar-alex.jpg",
      actorName: memberMap.get(n.actorId)?.displayName ?? "Finetroubles",
    })),
    subscription: subRows[0]
      ? {
          status: subRows[0].status,
          planName: subRows[0].planName,
          monthlyPriceCents: subRows[0].monthlyPriceCents,
          renewsAt: subRows[0].renewsAt.toISOString(),
        }
      : null,
    followIntegrity,
  };
}
