"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, MapPin, Store } from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import type { ListingDTO, PostDTO } from "@/lib/bootstrap";
import { formatMoney, type CurrencyCode, type LocaleCode, type ThemeMode } from "@/lib/i18n";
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
  const currency = ((viewer?.preferredCurrency as CurrencyCode) || "USD");
  const locale = ((viewer?.preferredLocale as LocaleCode) || "en");
  const theme = ((viewer?.preferredTheme as ThemeMode) || "daylight");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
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
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-full bg-slate-900 text-white px-4 py-2 text-xs font-semibold shadow-lg inline-flex items-center gap-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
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
  const [tab, setTab] = useState<"posts" | "shop">("posts");
  const [modalTab, setModalTab] = useState<"followers" | "following" | null>(null);

  const followersCount = getFollowersCount(profile.id, profile.followersCount);
  const followingCount = getFollowingCount(profile.id, profile.followingCount);

  return (
    <div className="ftv2-profile min-h-screen pb-12">
      <header
        className="sticky top-0 z-30 h-14 border-b ft-border backdrop-blur-md"
        style={{ backgroundColor: "var(--ft-header)" }}
      >
        <div className="max-w-3xl mx-auto h-full px-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold ft-ink hover:text-[#2563EB] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Feed</span>
          </Link>
          <Link href="/">
            <BrandMark size={26} compact />
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-5">
        <section className="ft-card ftv2-hero overflow-hidden rounded-[26px] ring-1 ring-slate-900/5 shadow-[0_28px_70px_-34px_rgba(15,23,42,0.45)]">
          <div className="relative h-48 bg-slate-200 sm:h-60">
            <img
              src={profile.coverUrl}
              alt={`${profile.displayName} cover`}
              className="h-full w-full object-cover transition-transform duration-700 ease-out hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-900/10 to-transparent" />
          </div>
          <div className="px-5 pb-5 sm:px-6">
            <div className="relative z-10 -mt-14 mb-3 flex flex-wrap items-end justify-between gap-3 sm:-mt-16">
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className="h-28 w-28 rounded-full border-[5px] border-white bg-white object-cover shadow-[0_16px_38px_-12px_rgba(15,23,42,0.5)] sm:h-[7.5rem] sm:w-[7.5rem]"
              />
              <FollowButton
                targetId={profile.id}
                targetName={profile.displayName}
                size="md"
                source="profile-header"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[26px] font-black leading-tight tracking-tight ft-ink sm:text-[30px]">{profile.displayName}</h1>
                <RoleBadge isVerified={profile.isVerified} role={profile.role} showText />
                {profile.hasStorefront ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Store className="w-3 h-3" />
                    <span>Verified Shop</span>
                  </span>
                ) : null}
              </div>
              <div className="text-xs ft-ink-muted flex flex-wrap items-center gap-3">
                <span>@{profile.handle}</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profile.location}
                </span>
              </div>
              <p className="text-sm ft-ink-secondary pt-1">{profile.bio}</p>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab("posts")}
                  className="group rounded-2xl bg-slate-50 px-2 py-3 text-center ring-1 ring-slate-900/5 transition hover:-translate-y-0.5 hover:bg-blue-50/70 hover:ring-blue-200 cursor-pointer"
                >
                  <p className="text-lg font-black leading-none ft-ink tabular-nums sm:text-xl">{posts.length}</p>
                  <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-400 transition group-hover:text-[#2563EB]">Posts</p>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("following")}
                  className="group rounded-2xl bg-slate-50 px-2 py-3 text-center ring-1 ring-slate-900/5 transition hover:-translate-y-0.5 hover:bg-blue-50/70 hover:ring-blue-200 cursor-pointer"
                >
                  <p className="text-lg font-black leading-none ft-ink tabular-nums sm:text-xl" data-testid="profile-following-count">{followingCount}</p>
                  <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-400 transition group-hover:text-[#2563EB]">Following</p>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab("followers")}
                  className="group rounded-2xl bg-slate-50 px-2 py-3 text-center ring-1 ring-slate-900/5 transition hover:-translate-y-0.5 hover:bg-blue-50/70 hover:ring-blue-200 cursor-pointer"
                >
                  <p className="text-lg font-black leading-none ft-ink tabular-nums sm:text-xl" data-testid="profile-followers-count">{followersCount}</p>
                  <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-400 transition group-hover:text-[#2563EB]">Followers</p>
                </button>
              </div>
            </div>
          </div>

          <div className="px-5 pb-5 pt-1 sm:px-6">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1 ring-1 ring-slate-900/5">
              <button
                type="button"
                onClick={() => setTab("posts")}
                className={`rounded-full py-2.5 text-[13px] font-extrabold cursor-pointer transition ${
                  tab === "posts"
                    ? "bg-white text-[#2563EB] shadow-sm ring-1 ring-slate-900/5"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Posts · {posts.length}
              </button>
              <button
                type="button"
                onClick={() => setTab("shop")}
                className={`rounded-full py-2.5 text-[13px] font-extrabold cursor-pointer transition ${
                  tab === "shop"
                    ? "bg-white text-[#2563EB] shadow-sm ring-1 ring-slate-900/5"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Shop · {listings.length}
              </button>
            </div>
          </div>
        </section>

        {tab === "posts" ? (
          posts.length === 0 ? (
            <div className="ft-card rounded-2xl p-10 text-center text-xs ft-ink-muted">
              No posts yet.
            </div>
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
                    onToast("Profile link copied!");
                  }}
                />
              ))}
            </div>
          )
        ) : listings.length === 0 ? (
          <div className="ft-card rounded-2xl p-10 text-center text-xs ft-ink-muted">
            No active Marketplace items yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {listings.map((item) => (
              <div key={item.id} className="ft-card rounded-2xl overflow-hidden">
                <div className="relative aspect-[16/10] bg-slate-100">
                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/90 px-3 py-1 text-xs font-bold text-white tabular-nums">
                    {formatMoney(item.priceCents, currency)}
                  </span>
                </div>
                <div className="p-4">
                  <div className="text-sm font-bold ft-ink">{item.title}</div>
                  <p className="text-xs ft-ink-muted mt-1">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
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
