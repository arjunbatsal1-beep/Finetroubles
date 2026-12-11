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
  Sparkles,
  Store,
  UserRound,
  Users,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import type { ListingDTO, PostDTO } from "@/lib/bootstrap";
import {
  formatMoney,
  formatRelativeTime,
  type CurrencyCode,
  type LocaleCode,
  type ThemeMode,
} from "@/lib/i18n";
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
  const { getFollowersCount, getFollowingCount, viewerId } = useFollow();
  const [tab, setTab] = useState<"posts" | "shop" | "about">("posts");
  const [modalTab, setModalTab] = useState<"followers" | "following" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const followersCount = getFollowersCount(profile.id, profile.followersCount);
  const followingCount = getFollowingCount(profile.id, profile.followingCount);
  const isOwnProfile = profile.id === viewerId;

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
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold ft-ink transition hover:text-[#2563EB]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to feed</span>
          </Link>
          <BrandMark size={26} compact />
          <button
            type="button"
            onClick={() => void shareProfile()}
            aria-label="Share this profile"
            className="flex h-8 w-8 items-center justify-center rounded-full border ft-border ft-ink-secondary transition hover:border-blue-300 hover:text-[#2563EB] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* cover */}
      <div className="relative h-40 w-full overflow-hidden bg-slate-200 sm:h-52">
        <img src={profile.coverUrl} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#F4F5F7] to-transparent" />
      </div>

      <main className="mx-auto max-w-5xl px-3 sm:px-4">
        <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* ===== identity card (sticky on desktop) ===== */}
          <aside className="lg:sticky lg:top-20 lg:-mt-16">
            <section className="ft-card overflow-hidden rounded-2xl">
              <div className="px-4 pt-4 sm:px-5">
                <div className="-mt-14 flex justify-center lg:justify-start">
                  <img
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    className="h-24 w-24 rounded-full border-4 border-white bg-white object-cover shadow-lg"
                  />
                </div>

                <div className="mt-3 text-center lg:text-left">
                  <div className="flex flex-wrap items-center justify-center gap-1.5 lg:justify-start">
                    <h1 className="text-lg font-extrabold tracking-tight ft-ink">
                      {profile.displayName}
                    </h1>
                    <RoleBadge isVerified={profile.isVerified} role={profile.role} />
                  </div>

                  <p className="mt-0.5 text-xs font-medium ft-ink-muted">@{profile.handle}</p>

                  <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] ft-ink-muted lg:justify-start">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {profile.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      Joined {joined}
                    </span>
                  </div>

                  {profile.hasStorefront && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <Store className="h-3 w-3" />
                      Verified shop · {formatMoney(3200, currency)}/mo
                    </span>
                  )}

                  <p className="mt-3 text-xs leading-relaxed ft-ink-secondary">{profile.bio}</p>
                </div>

                {/* stats */}
                <div className="mt-4 grid grid-cols-3 gap-1.5">
                  <StatButton
                    label="Followers"
                    value={followersCount}
                    testId="profile-followers-count"
                    onClick={() => setModalTab("followers")}
                  />
                  <StatButton
                    label="Following"
                    value={followingCount}
                    testId="profile-following-count"
                    onClick={() => setModalTab("following")}
                  />
                  <StatButton
                    label="Posts"
                    value={posts.length}
                    testId="profile-posts-count"
                    onClick={() => setTab("posts")}
                  />
                </div>
              </div>

              {/* ===== action buttons, rearranged ===== */}
              <div className="space-y-2 px-4 py-4 sm:px-5">
                {!isOwnProfile && (
                  <FollowButton
                    targetId={profile.id}
                    targetName={profile.displayName}
                    size="md"
                    source="profile-card"
                    className="w-full"
                  />
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={messageMember}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border ft-border bg-white px-3 text-xs font-semibold ft-ink transition hover:border-blue-300 hover:text-[#2563EB] cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Message
                  </button>
                  <button
                    type="button"
                    onClick={() => void shareProfile()}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border ft-border bg-white px-3 text-xs font-semibold ft-ink transition hover:border-blue-300 hover:text-[#2563EB] cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                </div>

                {!isOwnProfile && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setMenuOpen((o) => !o)}
                      aria-expanded={menuOpen}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full ft-surface-muted px-3 text-[11px] font-semibold ft-ink-muted transition hover:text-slate-900 cursor-pointer"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                      More options
                    </button>
                    {menuOpen && (
                      <div className="absolute bottom-11 left-0 right-0 z-20 overflow-hidden rounded-xl border ft-border bg-white py-1 shadow-lg">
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
                )}

                {isOwnProfile && (
                  <p className="rounded-xl bg-blue-50/70 px-3 py-2 text-center text-[11px] leading-relaxed text-blue-800">
                    This is your profile. Share it so more members can follow you.
                  </p>
                )}
              </div>
            </section>
          </aside>

          {/* ===== content column ===== */}
          <div className="min-w-0 pt-4 lg:pt-5">
            {/* tabs */}
            <div className="ft-card grid grid-cols-3 overflow-hidden rounded-2xl text-xs font-bold">
              {(
                [
                  ["posts", "Posts", posts.length, <UserRound key="p" className="h-3.5 w-3.5" />],
                  ["shop", "Shop", listings.length, <ShoppingBag key="s" className="h-3.5 w-3.5" />],
                  ["about", "About", null, <Sparkles key="a" className="h-3.5 w-3.5" />],
                ] as const
              ).map(([key, label, count, icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`flex items-center justify-center gap-1.5 py-3 transition cursor-pointer ${
                    tab === key
                      ? "bg-blue-50 text-[#2563EB]"
                      : "ft-ink-muted hover:text-slate-700"
                  }`}
                >
                  {icon}
                  <span>{label}</span>
                  {count !== null && (
                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] tabular-nums text-slate-600 shadow-xs">
                      {count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <section className="mt-4">
              {tab === "posts" ? (
                posts.length === 0 ? (
                  <EmptyState
                    icon={<UserRound className="h-5 w-5" />}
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
                    icon={<ShoppingBag className="h-5 w-5" />}
                    title="No items for sale"
                    text={
                      profile.hasStorefront
                        ? "This shop has no active listings right now."
                        : "This member has not opened a shop space yet."
                    }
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="ft-card rounded-2xl p-5">
                    <h2 className="text-sm font-bold ft-ink">About</h2>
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
                          <dd className="text-right font-semibold ft-ink">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="ft-card rounded-2xl p-5">
                    <h2 className="text-sm font-bold ft-ink">Quick actions</h2>
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setModalTab("followers")}
                        className="flex w-full items-center justify-between rounded-xl border ft-border px-3 py-2.5 text-left transition hover:border-blue-300 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 text-xs font-semibold ft-ink">
                          <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                          Followers
                        </span>
                        <span className="text-xs font-bold tabular-nums ft-ink">{followersCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalTab("following")}
                        className="flex w-full items-center justify-between rounded-xl border ft-border px-3 py-2.5 text-left transition hover:border-blue-300 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 text-xs font-semibold ft-ink">
                          <Users className="h-3.5 w-3.5 text-[#2563EB]" />
                          Following
                        </span>
                        <span className="text-xs font-bold tabular-nums ft-ink">{followingCount}</span>
                      </button>
                      <Link
                        href="/marketplace"
                        className="flex w-full items-center justify-between rounded-xl border ft-border px-3 py-2.5 text-left transition hover:border-blue-300"
                      >
                        <span className="inline-flex items-center gap-2 text-xs font-semibold ft-ink">
                          <Store className="h-3.5 w-3.5 text-emerald-600" />
                          Visit marketplace
                        </span>
                        <span className="text-xs ft-ink-muted">→</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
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

function StatButton({
  label,
  value,
  onClick,
  testId,
}: {
  label: string;
  value: number;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-0.5 rounded-xl border ft-border ft-surface-muted py-2 transition hover:border-blue-300 hover:bg-blue-50/60 cursor-pointer"
    >
      <span data-testid={testId} className="text-base font-extrabold tabular-nums ft-ink">
        {value}
      </span>
      <span className="text-[10px] ft-ink-muted">{label}</span>
    </button>
  );
}

function EmptyState({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="ft-card flex flex-col items-center gap-1.5 rounded-2xl px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full ft-surface-muted">{icon}</div>
      <p className="text-sm font-bold ft-ink">{title}</p>
      <p className="max-w-xs text-xs ft-ink-muted">{text}</p>
    </div>
  );
}
