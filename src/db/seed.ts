import "dotenv/config";
import crypto from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "./index";
import {
  users,
  follows,
  followAuditLogs,
  posts,
  postReactions,
  comments,
  stories,
  marketplaceListings,
  storefrontSubscriptions,
  groups,
  groupMembers,
  messages,
  donationsAndGifts,
  notifications,
} from "./schema";

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const DEMO_PASSWORD = "finetroubles2026";

export async function seedDatabase() {
  const existing = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  if ((existing[0]?.count ?? 0) > 0) {
    return { seeded: false };
  }

  const demoHash = hashPasswordSync(DEMO_PASSWORD);
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);
  const daysFromNow = (d: number) => new Date(now + d * 24 * 60 * 60 * 1000);

  await db
    .insert(users)
    .values([
      {
        id: "usr-alex",
        handle: "alexrivera",
        displayName: "Alex Rivera",
        bio: "Founder & product builder on Finetroubles. Testing clean social tools and supporting local makers.",
        avatarUrl: "/images/avatar-alex.jpg",
        coverUrl: "/images/post-studio.jpg",
        isVerified: true,
        hasStorefront: true,
        role: "admin",
        location: "Austin, USA",
        passwordHash: demoHash,
        preferredCurrency: "USD",
        preferredLocale: "en",
        preferredTheme: "daylight",
      },
      {
        id: "usr-maya",
        handle: "mayaceramics",
        displayName: "Maya Lin",
        bio: "Small-batch stoneware mugs, quiet morning light, and verified pop-up shop drops every Friday.",
        avatarUrl: "/images/avatar-maya.jpg",
        coverUrl: "/images/post-ceramics.jpg",
        isVerified: true,
        hasStorefront: true,
        role: "member",
        location: "Portland, USA",
        passwordHash: demoHash,
      },
      {
        id: "usr-marcus",
        handle: "marcusgoods",
        displayName: "Marcus Vance",
        bio: "Independent workwear & selvedge denim jackets cut and sewn in small runs. DM for custom sizing.",
        avatarUrl: "/images/avatar-marcus.jpg",
        coverUrl: "/images/post-jacket.jpg",
        isVerified: true,
        hasStorefront: true,
        role: "member",
        location: "Brooklyn, USA",
        passwordHash: demoHash,
      },
      {
        id: "usr-priya",
        handle: "priyamod",
        displayName: "Priya Nair",
        bio: "Community moderator keeping Finetroubles friendly, safe, and spam-free. Specialty coffee nerd.",
        avatarUrl: "/images/avatar-priya.jpg",
        coverUrl: "/images/post-coffee.jpg",
        isVerified: true,
        hasStorefront: false,
        role: "moderator",
        location: "Toronto, Canada",
        passwordHash: demoHash,
      },
      {
        id: "usr-elena",
        handle: "elenafilm",
        displayName: "Elena Rostova",
        bio: "35mm street & travel photographer. Sharing daily frames, analog gear reviews, and limited prints.",
        avatarUrl: "/images/avatar-elena.jpg",
        coverUrl: "/images/post-camera.jpg",
        isVerified: true,
        hasStorefront: true,
        role: "member",
        location: "Lisbon, Portugal",
        passwordHash: demoHash,
      },
      {
        id: "usr-amaka",
        handle: "amaka",
        displayName: "Amaka Okonkwo",
        bio: "Product designer. I collect vinyl and bad puns. Mirror of the live finetroubles.vercel.app profile for the Follow replacement demo.",
        avatarUrl: "https://finetroubles.vercel.app/images/hero-young.jpg",
        coverUrl: "https://finetroubles.vercel.app/images/hero-crowd.jpg",
        isVerified: false,
        hasStorefront: false,
        role: "member",
        location: "Lagos, Nigeria",
        passwordHash: demoHash,
        preferredCurrency: "USD",
        preferredLocale: "en",
        preferredTheme: "daylight",
      },
      {
        id: "usr-vanessa",
        handle: "vanessabot",
        displayName: "Vanessa",
        bio: "Friendly voice & auto-support assistant on Finetroubles. Ask me about shops, safety, or gifts anytime!",
        avatarUrl: "/images/avatar-priya.jpg",
        coverUrl: "/images/post-studio.jpg",
        isVerified: true,
        hasStorefront: false,
        role: "bot",
        location: "Always Online",
        passwordHash: demoHash,
      },
      {
        id: "usr-ftbot",
        handle: "finetroubles",
        displayName: "Finetroubles",
        bio: "Official platform account & support bot. Release updates, verified space alerts, and reliability logs.",
        avatarUrl: "/images/avatar-alex.jpg",
        coverUrl: "/images/post-studio.jpg",
        isVerified: true,
        hasStorefront: true,
        role: "bot",
        location: "Global",
        passwordHash: demoHash,
      },
    ])
    .onConflictDoNothing();

  // Seed initial follow relationships (Alex initially follows Marcus, Priya, and Finetroubles — leaves Maya, Elena, Vanessa ready to tap Follow!)
  await db
    .insert(follows)
    .values([
      { followerId: "usr-alex", targetId: "usr-marcus", createdAt: hoursAgo(48) },
      { followerId: "usr-alex", targetId: "usr-priya", createdAt: hoursAgo(36) },
      { followerId: "usr-alex", targetId: "usr-ftbot", createdAt: hoursAgo(24) },
      { followerId: "usr-maya", targetId: "usr-alex", createdAt: hoursAgo(20) },
      { followerId: "usr-maya", targetId: "usr-elena", createdAt: hoursAgo(18) },
      { followerId: "usr-maya", targetId: "usr-ftbot", createdAt: hoursAgo(16) },
      { followerId: "usr-marcus", targetId: "usr-alex", createdAt: hoursAgo(15) },
      { followerId: "usr-marcus", targetId: "usr-maya", createdAt: hoursAgo(14) },
      { followerId: "usr-priya", targetId: "usr-alex", createdAt: hoursAgo(12) },
      { followerId: "usr-priya", targetId: "usr-maya", createdAt: hoursAgo(10) },
      { followerId: "usr-priya", targetId: "usr-marcus", createdAt: hoursAgo(9) },
      { followerId: "usr-elena", targetId: "usr-maya", createdAt: hoursAgo(8) },
      { followerId: "usr-elena", targetId: "usr-marcus", createdAt: hoursAgo(7) },
      { followerId: "usr-elena", targetId: "usr-vanessa", createdAt: hoursAgo(6) },
      { followerId: "usr-vanessa", targetId: "usr-alex", createdAt: hoursAgo(5) },
      { followerId: "usr-ftbot", targetId: "usr-priya", createdAt: hoursAgo(4) },
    ])
    .onConflictDoNothing();

  // Synchronize exact follower/following counters directly from follows rows
  await db.execute(sql`
    UPDATE users u
    SET
      followers_count = COALESCE((SELECT COUNT(*)::int FROM follows f WHERE f.target_id = u.id), 0),
      following_count = COALESCE((SELECT COUNT(*)::int FROM follows f WHERE f.follower_id = u.id), 0)
  `);

  await db
    .insert(followAuditLogs)
    .values([
      {
        followerId: "usr-alex",
        targetId: "usr-marcus",
        action: "FOLLOWED",
        note: "Initial verified relationship",
        createdAt: hoursAgo(48),
      },
      {
        followerId: "usr-alex",
        targetId: "usr-priya",
        action: "FOLLOWED",
        note: "Initial verified relationship",
        createdAt: hoursAgo(36),
      },
      {
        followerId: "usr-alex",
        targetId: "usr-ftbot",
        action: "FOLLOWED",
        note: "Subscribed to platform alerts",
        createdAt: hoursAgo(24),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(stories)
    .values([
      {
        id: "sty-1",
        authorId: "usr-maya",
        mediaUrl: "/images/post-ceramics.jpg",
        caption: "Kiln just cooled! 14 speckled morning mugs go live in my shop today.",
        accentColor: "#2563EB",
        createdAt: hoursAgo(2),
      },
      {
        id: "sty-2",
        authorId: "usr-marcus",
        mediaUrl: "/images/post-jacket.jpg",
        caption: "Fresh batch of indigo chore jackets wrapped and ready to ship.",
        accentColor: "#10B981",
        createdAt: hoursAgo(4),
      },
      {
        id: "sty-3",
        authorId: "usr-elena",
        mediaUrl: "/images/post-camera.jpg",
        caption: "Packing 4 rolls of 400 speed film for golden hour around Lisbon.",
        accentColor: "#F43F5E",
        createdAt: hoursAgo(5),
      },
      {
        id: "sty-4",
        authorId: "usr-priya",
        mediaUrl: "/images/post-coffee.jpg",
        caption: "Morning pour-over before checking community moderation queue.",
        accentColor: "#F59E0B",
        createdAt: hoursAgo(6),
      },
      {
        id: "sty-5",
        authorId: "usr-ftbot",
        mediaUrl: "/images/post-studio.jpg",
        caption: "Follow button upgraded with database unique protection & double-tap lock.",
        accentColor: "#2563EB",
        createdAt: hoursAgo(1),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(posts)
    .values([
      {
        id: "post-1",
        authorId: "usr-maya",
        content:
          "Just unloaded the Friday kiln! Soft speckled stoneware mugs finished in matte oat glaze. Tap Follow to get a ping before the next micro-drop sells out.",
        mediaUrl: "/images/post-ceramics.jpg",
        mediaType: "image",
        groupName: "Indie Makers",
        listingPriceCents: 3800,
        reactionsCount: 2,
        commentsCount: 2,
        createdAt: hoursAgo(2),
      },
      {
        id: "post-2",
        authorId: "usr-marcus",
        content:
          "Three months in our Verified Marketplace Space ($32/month) and repeat buyers now make up half our orders. Here is our heavyweight indigo chore jacket restock.",
        mediaUrl: "/images/post-jacket.jpg",
        mediaType: "image",
        groupName: "Small Shop Owners",
        listingPriceCents: 14500,
        reactionsCount: 2,
        commentsCount: 1,
        createdAt: hoursAgo(5),
      },
      {
        id: "post-3",
        authorId: "usr-elena",
        content:
          "Short daylight reel check: why I still trust a fully mechanical 35mm film camera when traveling light. Crisp shutter, zero distractions, timeless grain.",
        mediaUrl: "/images/post-camera.jpg",
        mediaType: "reel",
        groupName: "Analog & Reels",
        listingPriceCents: 29000,
        reactionsCount: 1,
        commentsCount: 1,
        createdAt: hoursAgo(8),
      },
      {
        id: "post-4",
        authorId: "usr-priya",
        content:
          "Morning coffee check-in for the Finetroubles crew! The Follow button is now locked against fast double-taps and duplicates in Postgres. Drop a note below if you spot anything weird.",
        mediaUrl: "/images/post-coffee.jpg",
        mediaType: "image",
        groupName: "Community Desk",
        listingPriceCents: null,
        reactionsCount: 3,
        commentsCount: 1,
        createdAt: hoursAgo(11),
      },
      {
        id: "post-5",
        authorId: "usr-ftbot",
        content:
          "Weekend Pop-Up Reel: tour our newest Verified Creator Spaces across Austin, Portland, Toronto, and Lisbon. Verified members can rent a dedicated shop space for $32/month (USD).",
        mediaUrl: "/images/post-studio.jpg",
        mediaType: "reel",
        groupName: "Official Updates",
        listingPriceCents: 3200,
        reactionsCount: 2,
        commentsCount: 0,
        createdAt: hoursAgo(16),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(postReactions)
    .values([
      { postId: "post-1", userId: "usr-priya", type: "love" },
      { postId: "post-1", userId: "usr-elena", type: "fire" },
      { postId: "post-2", userId: "usr-alex", type: "like" },
      { postId: "post-2", userId: "usr-maya", type: "fire" },
      { postId: "post-3", userId: "usr-maya", type: "love" },
      { postId: "post-4", userId: "usr-alex", type: "like" },
      { postId: "post-4", userId: "usr-marcus", type: "like" },
      { postId: "post-4", userId: "usr-maya", type: "love" },
      { postId: "post-5", userId: "usr-priya", type: "fire" },
      { postId: "post-5", userId: "usr-marcus", type: "like" },
    ])
    .onConflictDoNothing();

  await db
    .insert(comments)
    .values([
      {
        postId: "post-1",
        authorId: "usr-priya",
        content: "That matte oat glaze came out so clean! Saving one for my morning brew.",
        createdAt: hoursAgo(1),
      },
      {
        postId: "post-1",
        authorId: "usr-elena",
        content: "The warm window shadows make these look straight out of a magazine.",
        createdAt: hoursAgo(1),
      },
      {
        postId: "post-2",
        authorId: "usr-maya",
        content: "Still wearing mine in the studio every weekend. Holds up great!",
        createdAt: hoursAgo(4),
      },
      {
        postId: "post-3",
        authorId: "usr-marcus",
        content: "Nothing beats a clean mechanical shutter sound.",
        createdAt: hoursAgo(6),
      },
      {
        postId: "post-4",
        authorId: "usr-alex",
        content: "Tested rapid tapping Follow 10 times straight — clean single row in DB every time!",
        createdAt: hoursAgo(9),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(marketplaceListings)
    .values([
      {
        id: "lst-1",
        sellerId: "usr-maya",
        title: "Speckled Stoneware Mug Set (2pc)",
        description: "Wheel-thrown 12oz ceramic mugs finished with food-safe matte oat glaze.",
        priceCents: 3800,
        category: "Home & Craft",
        imageUrl: "/images/post-ceramics.jpg",
        status: "active",
      },
      {
        id: "lst-2",
        sellerId: "usr-marcus",
        title: "Selvedge Indigo Chore Jacket",
        description: "13oz Japanese cotton canvas chore coat with reinforced studio pockets.",
        priceCents: 14500,
        category: "Apparel",
        imageUrl: "/images/post-jacket.jpg",
        status: "active",
      },
      {
        id: "lst-3",
        sellerId: "usr-elena",
        title: "Restored 35mm Classic Film Camera",
        description: "Clean light seals, calibrated shutter, includes braided wrist strap.",
        priceCents: 29000,
        category: "Photography",
        imageUrl: "/images/post-camera.jpg",
        status: "active",
      },
      {
        id: "lst-4",
        sellerId: "usr-ftbot",
        title: "Creator Corner Pop-Up Kit",
        description: "Verified storefront display starter guide, tags, and QR gift card stand.",
        priceCents: 4900,
        category: "Shop Tools",
        imageUrl: "/images/post-studio.jpg",
        status: "active",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(storefrontSubscriptions)
    .values([
      { userId: "usr-alex", planName: "Verified Space", monthlyPriceCents: 3200, status: "active", renewsAt: daysFromNow(22) },
      { userId: "usr-maya", planName: "Verified Space", monthlyPriceCents: 3200, status: "active", renewsAt: daysFromNow(14) },
      { userId: "usr-marcus", planName: "Verified Space", monthlyPriceCents: 3200, status: "active", renewsAt: daysFromNow(9) },
      { userId: "usr-elena", planName: "Verified Space", monthlyPriceCents: 3200, status: "active", renewsAt: daysFromNow(27) },
    ])
    .onConflictDoNothing();

  await db
    .insert(groups)
    .values([
      {
        id: "grp-1",
        name: "Indie Makers",
        slug: "indie-makers",
        description: "Share studio progress, ceramic glazes, woodcraft, and weekend market schedules.",
        category: "Crafts",
        coverUrl: "/images/post-ceramics.jpg",
        membersCount: 4,
      },
      {
        id: "grp-2",
        name: "Small Shop Owners",
        slug: "small-shop-owners",
        description: "Tips for verified members renting a $32/month Marketplace space.",
        category: "Marketplace",
        coverUrl: "/images/post-studio.jpg",
        membersCount: 3,
      },
      {
        id: "grp-3",
        name: "Analog & Reels",
        slug: "analog-and-reels",
        description: "Short daylight video stories, 35mm scans, and honest camera notes.",
        category: "Media",
        coverUrl: "/images/post-camera.jpg",
        membersCount: 2,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(groupMembers)
    .values([
      { groupId: "grp-1", userId: "usr-alex" },
      { groupId: "grp-1", userId: "usr-maya" },
      { groupId: "grp-1", userId: "usr-marcus" },
      { groupId: "grp-1", userId: "usr-priya" },
      { groupId: "grp-2", userId: "usr-maya" },
      { groupId: "grp-2", userId: "usr-marcus" },
      { groupId: "grp-2", userId: "usr-elena" },
      { groupId: "grp-3", userId: "usr-elena" },
      { groupId: "grp-3", userId: "usr-alex" },
    ])
    .onConflictDoNothing();

  await db
    .insert(messages)
    .values([
      {
        senderId: "usr-vanessa",
        receiverId: "usr-alex",
        content:
          "Hi Alex! I am Vanessa, your Finetroubles assistant. Ask me about the Follow button fix, verified $32/month shops, or gift cards anytime.",
        messageType: "text",
        createdAt: hoursAgo(3),
      },
      {
        senderId: "usr-maya",
        receiverId: "usr-alex",
        content: "Hey! Thanks for sharing the kiln preview. I listed the speckled mug set in Marketplace.",
        messageType: "text",
        createdAt: hoursAgo(2),
      },
      {
        senderId: "usr-ftbot",
        receiverId: "usr-alex",
        content:
          "Status update: UNIQUE (follower_id, target_id) constraint and double-tap protection are online with 0 duplicate rows.",
        messageType: "text",
        createdAt: hoursAgo(1),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(donationsAndGifts)
    .values([
      {
        senderId: "usr-alex",
        recipientId: "usr-maya",
        kind: "gift_card",
        amountCents: 2500,
        note: "Congrats on the new Friday drop!",
        createdAt: hoursAgo(14),
      },
      {
        senderId: "usr-priya",
        recipientId: "usr-elena",
        kind: "donation",
        amountCents: 1500,
        note: "For your next roll of 35mm film.",
        createdAt: hoursAgo(7),
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(notifications)
    .values([
      {
        userId: "usr-alex",
        actorId: "usr-maya",
        kind: "follow",
        message: "Maya Lin started following you.",
        isRead: false,
        createdAt: hoursAgo(3),
      },
      {
        userId: "usr-alex",
        actorId: "usr-priya",
        kind: "comment",
        message: "Priya Nair posted a Follow button check-in in Community Desk.",
        isRead: false,
        createdAt: hoursAgo(2),
      },
      {
        userId: "usr-alex",
        actorId: "usr-ftbot",
        kind: "system",
        message: "Follow button unique database rule is active (0 duplicates).",
        isRead: true,
        createdAt: hoursAgo(1),
      },
    ])
    .onConflictDoNothing();

  // Keep post reactions count accurate
  const allPosts = await db.select({ id: posts.id }).from(posts);
  for (const p of allPosts) {
    await db
      .update(posts)
      .set({
        reactionsCount: sql`(SELECT COUNT(*)::int FROM post_reactions r WHERE r.post_id = ${p.id})`,
        commentsCount: sql`(SELECT COUNT(*)::int FROM comments c WHERE c.post_id = ${p.id})`,
      })
      .where(eq(posts.id, p.id));
  }

  return { seeded: true };
}

let seedPromise: Promise<{ seeded: boolean }> | null = null;

export function ensureSeeded(): Promise<{ seeded: boolean }> {
  if (!seedPromise) {
    seedPromise = seedDatabase().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

// Allow running directly via `npx tsx src/db/seed.ts`
const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts");

if (isDirectExecution) {
  import("dotenv/config")
    .then(() => seedDatabase())
    .then((res) => {
      console.log(res.seeded ? "Seeded Finetroubles database." : "Database already seeded.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}
