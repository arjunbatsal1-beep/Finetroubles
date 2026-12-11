"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Share2,
  ShoppingBag,
  Store,
  UserRound,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import type { ListingDTO, PostDTO } from "@/lib/bootstrap";
import { formatMoney, formatRelativeTime, type CurrencyCode, type LocaleCode, type ThemeMode } from "@/lib/i18n";
import { BrandMark } from "./BrandMark";
import { RoleBadge } from "./RoleBadge";
import { FollowProvider, useFollow, type FollowIntegrityState } from "./FollowProvider";
import { FollowButton } from "./FollowButton";
import { FollowListModal } from "./FollowListModal";
import { PostCard } from "./PostCard";

export function ProfileView({
  profile,
  viewer,
  initialPosts,
  listings,
  initialFollowingIds,
  initialCounts,
  initialIntegrity,
}: {
  profile: SafeUser;
  viewer: SafeUser | null;
  initialPosts: PostDTO[];
  listings: ListingDTO[];
  initialFollowingIds: string[];
  initialCounts: Record<string, { followersCount: number; followingCount: number }>;
  initialIntegrity: FollowIntegrityState;
}) {
  const [posts, setPosts] = useState<PostDTO[]>(initialPosts);
  const [toast, setToast] = useState<string | null>(null);
  const currency = (viewer?.preferredCurrency as CurrencyCode) || "USD";
  const locale = (viewer?.preferredLocale as LocaleCode) || "en";
  const theme = (viewer?.preferredTheme as ThemeMode) || "daylight";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  const handleReact = async (postId: string, type: "like" | "love" | "fire") => {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, reactionsCount: data.reactionsCount, viewerReaction: data.viewerReaction }
          : p
      )
    );
  };

  const handleComment = async (postId: string, content: string) => {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, commentsCount: data.commentsCount, comments: [...p.comments, data.comment] }
          : p
      )
    );
  };

  return (
    <FollowProvider
      viewerId={viewer?.id ?? null}
      locale={locale}
      initialFollowingIds={initialFollowingIds}
      initialCounts={initialCounts}
      initialIntegrity={initialIntegrity}
      onToast={(m) => showToast(m)}
    >
      <ProfileInner
        profile={profile}
        posts={posts}
        listings={listings}
        currency={currency}
        onReact={handleReact}
        onComment={handleComment}
        onToast={showToast}
      />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg inline-flex items-center gap-2"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toast}</span>
        </div>
      ) : null}
    </FollowProvider>
  );
}

function ProfileInner({
  profile,
  posts,
  listings,
  currency,
  onReact,
  onComment,
  onToast,
}: {
  profile: SafeUser;
  posts: PostDTO[];
  listings: ListingDTO[];
  currency: CurrencyCode;
  onReact: (postId: string, type: "like" | "love" | "fire") => Promise<void>;
  onComment: (postId: string, content: string) => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const { getFollowersCount, getFollowingCount } = useFollow();
  const [tab, setTab] = useState<"posts" | "shop" | "about">("posts");
  const [modalTab, setModalTab] = useState<"followers" | "following" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const followersCount = getFollowersCount(profile.id, profile.followersCount);
  const followingCount = getFollowingCount(profile.id, profile.followingCount);
  const isOwnProfile = profile.id === useFollow().viewerId;

  const joined = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const shareProfile = async () => {
    const url = `${window.location.origin}/profile/${profile.handle}`;
    try {
      await navigator.clipboard.writeText(url);
      onToast("Profile link copied");
    } catch {
      onToast(url);
    }
  };

  const messageMember = () => {
    try {
      window.localStorage.setItem("ft-open-chat", profile.id);
    } catch {
      /* ignore */
    }
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen pb-16">
      {/* top bar */}
      <header
        className="sticky top-0 z-30 h-14 border-b ft-border backdrop-blur-md"
        style={{ backgroundColor: "var(--ft-header)" }}
      >
        <div className="mx-auto flex h-full max-w-3xl items-center justify-between gap-3 px-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold ft-ink transition hover:text-[#2563EB]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Link>
          <BrandMark size={26} compact />
          <span className="w-12" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-3 pt-4 sm:px-4">
        {/* profile card */}
        <section className="ft-card overflow-hidden rounded-2xl">
          {/* cover */}
          <div className="relative h-36 bg-slate-200 sm:h-44">
            <img
              src={profile.coverUrl}
              alt={`${profile.displayName} cover`}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 to-transparent" />
          </div>

          <div className="px-4 pb-5 sm:px-6">
            {/* avatar + primary action */}
            <div className="relative z-10 -mt-10 flex items-end justify-between gap-3">
              <div className="relative">
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="h-20 w-20 rounded-full border-4 border-white bg-white object-cover shadow-md sm:h-24 sm:w-24"
                />
                {profile.isVerified && (
                  <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow">
                    <BadgeCheck className="h-5 w-5 fill-emerald-500 text-white" />
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 pb-1">
                {!isOwnProfile && <FollowButton targetId={profile.id} targetName={profile.displayName} size="md" source="profile-header" />}
              </div>
            </div>

            {/* identity */}
            <div className="mt-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold tracking-tight ft-ink">{profile.displayName}</h1>
                <RoleBadge isVerified={profile.isVerified} role={profile.role} showText />
                {profile.hasStorefront && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <Store className="h-3 w-3" />
                    Verified shop
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ft-ink-muted">
                <span className="font-medium">@{profile.handle}</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {profile.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3 w-3" />
                  Joined {joined}
                </span>
              </div>

              <p className="max-w-2xl pt-1 text-sm leading-relaxed ft-ink-secondary">{profile.bio}</p>
            </div>

            {/* stats */}
            <div className="mt-4 grid grid-cols-3 overflow-hidden rounded-xl border ft-border ft-surface-muted">
              <button
                type="button"
                onClick={() => setModalTab("followers")}
                className="flex flex-col items-center gap-0.5 py-2.5 transition hover:bg-blue-50/60 cursor-pointer"
              >
                <span data-testid="profile-followers-count" className="text-base font-extrabold tabular-nums ft-ink">
                  {followersCount}
                </span>
                <span className="text-[11px] ft-ink-muted">Followers</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab("following")}
                className="flex flex-col items-center gap-0.5 border-x ft-border py-2.5 transition hover:bg-blue-50/60 cursor-pointer"
              >
                <span data-testid="profile-following-count" className="text-base font-extrabold tabular-nums ft-ink">
                  {followingCount}
                </span>
                <span className="text-[11px] ft-ink-muted">Following</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("posts")}
                className="flex flex-col items-center gap-0.5 py-2.5 transition hover:bg-blue-50/60 cursor-pointer"
              >
                <span className="text-base font-extrabold tabular-nums ft-ink">{posts.length}</span>
                <span className="text-[11px] ft-ink-muted">Posts</span>
              </button>
            </div>

            {/* secondary actions */}
            {!isOwnProfile && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={messageMember}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border ft-border bg-white px-3.5 text-xs font-semibold ft-ink transition hover:border-blue-300 hover:text-[#2563EB] cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Message
                </button>
                <button
                  type="button"
                  onClick={() => void shareProfile()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border ft-border bg-white px-3.5 text-xs font-semibold ft-ink transition hover:border-blue-300 hover:text-[#2563EB] cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((o) => !o)}
                    aria-label="More options"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border ft-border bg-white ft-ink-secondary transition hover:border-blue-300 cursor-pointer"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 top-10 z-20 w-44 overflow-hidden rounded-xl border ft-border bg-white py-1 shadow-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onToast("Thanks — our moderators will review this profile.");
                        }}
                        className="block w-full px-3 py-2 text-left text-xs ft-ink transition hover:bg-slate-50 cursor-pointer"
                      >
                        Report profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onToast(`${profile.displayName} is blocked.`);
                        }}
                        className="block w-full px-3 py-2 text-left text-xs text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                      >
                        Block
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {isOwnProfile && (
              <p className="mt-3 rounded-xl bg-blue-50/70 px-3 py-2 text-[11px] text-blue-800">
                This is your profile. Share it so more members can follow you.
              </p>
            )}
          </div>

          {/* tabs */}
          <div className="grid grid-cols-3 border-t ft-border text-xs font-bold">
            {(
              [
                ["posts", "Posts", posts.length],
                ["shop", "Shop", listings.length],
                ["about", "About", null],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex items-center justify-center gap-1.5 border-b-2 py-3 transition cursor-pointer ${
                  tab === key ? "border-[#2563EB] text-[#2563EB]" : "border-transparent ft-ink-muted hover:text-slate-700"
                }`}
              >
                {key === "posts" ? <UserRound className="h-3.5 w-3.5" /> : null}
                {key === "shop" ? <ShoppingBag className="h-3.5 w-3.5" /> : null}
                <span>{label}</span>
                {count !== null && (
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] tabular-nums text-slate-600">
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* tab content */}
        <section className="mt-4">
          {tab === "posts" ? (
            posts.length === 0 ? (
              <EmptyState
                title="No posts yet"
                text="When this member shares something, it will appear here."
              />
            ) : (
              <div className="space-y-4">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currency={currency}
                    onReact={onReact}
                    onComment={onComment}
                    onGiftAuthor={() => onToast("Open Gifts & Donations on the home page to tip.")}
                    onShare={(p) => {
                      navigator.clipboard
                        ?.writeText(`${window.location.origin}/profile/${p.author.handle}`)
                        .catch(() => {});
                      onToast("Profile link copied");
                    }}
                  />
                ))}
              </div>
            )
          ) : tab === "shop" ? (
            listings.length === 0 ? (
              <EmptyState
                title="No items for sale"
                text={profile.hasStorefront ? "This shop has no active listings right now." : "This member has not opened a shop space yet."}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {listings.map((item) => (
                  <article key={item.id} className="ft-card overflow-hidden rounded-2xl">
                    <div className="relative aspect-[16/10] bg-slate-100">
                      <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                      <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/90 px-3 py-1 text-xs font-bold tabular-nums text-white">
                        {formatMoney(item.priceCents, currency)}
                      </span>
                    </div>
                    <div className="p-4">
                      <h3 className="text-sm font-bold ft-ink">{item.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs ft-ink-muted">{item.description}</p>
                      <Link
                        href="/marketplace"
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        View in marketplace
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : (
            <div className="ft-card rounded-2xl p-5">
              <h2 className="text-sm font-bold ft-ink">About {profile.displayName.split(" ")[0]}</h2>
              <dl className="mt-3 divide-y ft-border text-xs">
                {[
                  ["Handle", `@${profile.handle}`],
                  ["Location", profile.location],
                  ["Joined", joined],
                  ["Account", profile.isVerified ? "Verified member" : "Member"],
                  ["Role", profile.role === "bot" ? "Automated assistant" : profile.role],
                  ["Marketplace space", profile.hasStorefront ? "Active ($32/month)" : "Not renting"],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="ft-ink-muted">{label}</dt>
                    <dd className="font-semibold ft-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      </main>

      {modalTab ? (
        <FollowListModal
          userId={profile.id}
          displayName={profile.displayName}
          initialTab={modalTab}
          onClose={() => setModalTab(null)}
        />
      ) : null}
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="ft-card flex flex-col items-center gap-1.5 rounded-2xl px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full ft-surface-muted">
        <UserRound className="h-5 w-5 ft-ink-muted" />
      </div>
      <p className="text-sm font-bold ft-ink">{title}</p>
      <p className="max-w-xs text-xs ft-ink-muted">{text}</p>
    </div>
  );
}
