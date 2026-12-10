import { sql } from "drizzle-orm";
import {
  pgTable,
  serial,
  text,
  boolean,
  integer,
  timestamp,
  unique,
  uniqueIndex,
  index,
  check,
  jsonb,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  handle: text("handle").notNull().unique(),
  displayName: text("display_name").notNull(),
  bio: text("bio").notNull().default(""),
  avatarUrl: text("avatar_url").notNull(),
  coverUrl: text("cover_url").notNull().default("/images/post-studio.jpg"),
  isVerified: boolean("is_verified").notNull().default(false),
  hasStorefront: boolean("has_storefront").notNull().default(false),
  role: text("role").notNull().default("member"), // 'member' | 'moderator' | 'admin' | 'bot'
  location: text("location").notNull().default("Austin, TX"),
  followersCount: integer("followers_count").notNull().default(0),
  followingCount: integer("following_count").notNull().default(0),
  passwordHash: text("password_hash").notNull(),
  preferredCurrency: text("preferred_currency").notNull().default("USD"),
  preferredLocale: text("preferred_locale").notNull().default("en"),
  preferredTheme: text("preferred_theme").notNull().default("daylight"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

/**
 * Core follows relationship table.
 * Enforces:
 * 1. UNIQUE (follower_id, target_id) -> prevents duplicate follow rows at the database level.
 * 2. CHECK (follower_id <> target_id) -> blocks self-following at the database level.
 */
export const follows = pgTable(
  "follows",
  {
    id: serial("id").primaryKey(),
    followerId: text("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetId: text("target_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique("follows_follower_target_unique").on(table.followerId, table.targetId),
    check("follows_no_self_follow", sql`${table.followerId} <> ${table.targetId}`),
    index("follows_follower_idx").on(table.followerId),
    index("follows_target_idx").on(table.targetId),
  ]
);

export const followAuditLogs = pgTable(
  "follow_audit_logs",
  {
    id: serial("id").primaryKey(),
    followerId: text("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetId: text("target_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: text("action").notNull(), // 'FOLLOWED' | 'UNFOLLOWED' | 'BLOCKED_DUPLICATE' | 'BLOCKED_SELF'
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("follow_audit_created_idx").on(table.createdAt)]
);

export const posts = pgTable(
  "posts",
  {
    id: text("id").primaryKey(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    mediaUrl: text("media_url"),
    mediaType: text("media_type"), // 'image' | 'reel' | null
    groupName: text("group_name"),
    listingPriceCents: integer("listing_price_cents"),
    reactionsCount: integer("reactions_count").notNull().default(0),
    commentsCount: integer("comments_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("posts_author_idx").on(table.authorId)]
);

export const postReactions = pgTable(
  "post_reactions",
  {
    id: serial("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("like"), // 'like' | 'love' | 'fire'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("post_reactions_post_user_unique").on(table.postId, table.userId)]
);

export const comments = pgTable(
  "comments",
  {
    id: serial("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("comments_post_idx").on(table.postId)]
);

export const stories = pgTable("stories", {
  id: text("id").primaryKey(),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  mediaUrl: text("media_url").notNull(),
  caption: text("caption").notNull(),
  accentColor: text("accent_color").notNull().default("#2563EB"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const marketplaceListings = pgTable(
  "marketplace_listings",
  {
    id: text("id").primaryKey(),
    sellerId: text("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    priceCents: integer("price_cents").notNull(),
    category: text("category").notNull().default("Handmade"),
    imageUrl: text("image_url").notNull(),
    status: text("status").notNull().default("active"), // 'active' | 'sold'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("listings_seller_idx").on(table.sellerId)]
);

export const storefrontSubscriptions = pgTable("storefront_subscriptions", {
  id: serial("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  planName: text("plan_name").notNull().default("Verified Space"),
  monthlyPriceCents: integer("monthly_price_cents").notNull().default(3200),
  status: text("status").notNull().default("active"), // 'active' | 'cancelled'
  renewsAt: timestamp("renews_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const groups = pgTable("groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  coverUrl: text("cover_url").notNull(),
  membersCount: integer("members_count").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const groupMembers = pgTable(
  "group_members",
  {
    id: serial("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("group_members_unique").on(table.groupId, table.userId)]
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    senderId: text("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    receiverId: text("receiver_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    messageType: text("message_type").notNull().default("text"), // 'text' | 'audio_call' | 'video_call'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("messages_sender_idx").on(table.senderId),
    index("messages_receiver_idx").on(table.receiverId),
  ]
);

export const donationsAndGifts = pgTable("donations_and_gifts", {
  id: serial("id").primaryKey(),
  senderId: text("sender_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  recipientId: text("recipient_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("donation"), // 'donation' | 'gift_card'
  amountCents: integer("amount_cents").notNull(),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Mirrors the live app's admin_settings: payment methods + marketplace switches. */
export const adminSettings = pgTable("admin_settings", {
  id: serial("id").primaryKey(),
  settingKey: text("setting_key").notNull().default("main"),
  methods: jsonb("methods").notNull().default([]),
  marketplacePaymentsEnabled: boolean("marketplace_payments_enabled").notNull().default(true),
  marketplaceShowMethods: boolean("marketplace_show_methods").notNull().default(true),
  marketplacePaymentInstructions: text("marketplace_payment_instructions").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Marketplace spaces that verified members can rent ($32/month by default). */
export const marketplaceSpaces = pgTable("marketplace_spaces", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull().default(""),
  priceCents: integer("price_cents").notNull().default(3200),
  imageUrl: text("image_url").notNull().default("/images/post-studio.jpg"),
  status: text("status").notNull().default("available"), // available | rented
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** A member asking to rent a space. Creates an admin notification. */
export const spaceRentRequests = pgTable("space_rent_requests", {
  id: serial("id").primaryKey(),
  spaceId: text("space_id")
    .notNull()
    .references(() => marketplaceSpaces.id, { onDelete: "cascade" }),
  requesterId: text("requester_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  requesterName: text("requester_name").notNull(),
  paymentMethod: text("payment_method").notNull(),
  months: integer("months").notNull().default(1),
  amountCents: integer("amount_cents").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | paid
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: text("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // 'follow' | 'reaction' | 'comment' | 'gift' | 'system'
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("notifications_user_idx").on(table.userId)]
);
