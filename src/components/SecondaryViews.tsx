"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bot,
  Check,
  Film,
  Gift,
  Globe2,
  Heart,
  Palette,
  Phone,
  Play,
  Plus,
  Send,
  Shield,
  Store,
  Users,
  Video,
  Volume2,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import type {
  GiftDTO,
  GroupDTO,
  ListingDTO,
  MessageDTO,
  PostDTO,
  SubscriptionDTO,
} from "@/lib/bootstrap";
import {
  formatMoney,
  formatRelativeTime,
  type CurrencyCode,
  type ThemeMode,
} from "@/lib/i18n";
import { FollowButton } from "./FollowButton";
import { RoleBadge } from "./RoleBadge";
import { BrandMark } from "./BrandMark";
import { FollowIntegrityPanel } from "./FollowIntegrityPanel";
import { RentRequestsPanel } from "./marketplace/RentRequestsPanel";
import { useFollow } from "./FollowProvider";

export function PeopleDirectoryView({
  members,
  onOpenFollowList,
}: {
  members: SafeUser[];
  onOpenFollowList: (user: SafeUser, tab: "followers" | "following") => void;
}) {
  const { viewerId, getFollowersCount, getFollowingCount, isFollowing } = useFollow();
  const [filter, setFilter] = useState<"all" | "following" | "not_following" | "bots">("all");

  const filtered = members.filter((m) => {
    if (filter === "bots") return m.role === "bot";
    if (filter === "following") return isFollowing(m.id);
    if (filter === "not_following") return m.id !== viewerId && !isFollowing(m.id);
    return true;
  });

  return (
    <div className="space-y-4">
      <FollowIntegrityPanel members={members} />

      <div className="ft-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold ft-ink">Members &amp; Creators</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All"],
                ["following", "Following"],
                ["not_following", "Discover"],
                ["bots", "Bots"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition ${
                  filter === key
                    ? "bg-[#2563EB] text-white"
                    : "ft-surface-muted ft-ink-secondary border ft-border hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((member) => {
            const followersCount = getFollowersCount(member.id, member.followersCount);
            const followingCount = getFollowingCount(member.id, member.followingCount);
            return (
              <div
                key={member.id}
                className="rounded-xl border ft-border p-4 flex flex-col justify-between gap-3"
                style={{ backgroundColor: "var(--ft-surface-muted)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/profile/${member.handle}`}
                    className="flex items-center gap-3 min-w-0 group"
                  >
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName}
                      className="w-11 h-11 rounded-full object-cover border ft-border shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-bold ft-ink truncate group-hover:text-[#2563EB]">
                          {member.displayName}
                        </span>
                        <RoleBadge isVerified={member.isVerified} role={member.role} showText />
                      </div>
                      <div className="text-xs ft-ink-muted truncate">
                        @{member.handle} · {member.location}
                      </div>
                    </div>
                  </Link>
                  <FollowButton
                    targetId={member.id}
                    targetName={member.displayName}
                    size="xs"
                    source="people-directory"
                  />
                </div>
                <p className="text-xs ft-ink-secondary line-clamp-2">{member.bio}</p>
                <div className="flex items-center gap-4 text-xs pt-1 border-t ft-border">
                  <button
                    type="button"
                    onClick={() => onOpenFollowList(member, "followers")}
                    className="hover:underline cursor-pointer tabular-nums"
                  >
                    <strong className="ft-ink" data-testid={`followers-count-${member.id}`}>
                      {followersCount}
                    </strong>{" "}
                    <span className="ft-ink-muted">Followers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFollowList(member, "following")}
                    className="hover:underline cursor-pointer tabular-nums"
                  >
                    <strong className="ft-ink">{followingCount}</strong>{" "}
                    <span className="ft-ink-muted">Following</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ReelsView({
  posts,
  onReact,
}: {
  posts: PostDTO[];
  onReact: (postId: string, type: "like" | "love" | "fire") => void;
}) {
  const reels = posts.filter((p) => p.mediaType === "reel" || p.mediaUrl);
  const [playingId, setPlayingId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold ft-ink flex items-center gap-2">
          <Film className="w-4 h-4 text-rose-500" />
          <span>Reels</span>
        </h2>
        <span className="text-xs ft-ink-muted">{reels.length} creator clips</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {reels.map((reel) => {
          const isPlaying = playingId === reel.id;
          return (
            <div
              key={reel.id}
              className="relative rounded-2xl overflow-hidden border ft-border bg-slate-900 aspect-[4/5] group shadow-sm"
            >
              <img
                src={reel.mediaUrl ?? "/images/post-studio.jpg"}
                alt={reel.content}
                className={`w-full h-full object-cover transition duration-700 ${
                  isPlaying ? "scale-105 brightness-95" : "brightness-90 group-hover:scale-[1.02]"
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/35" />

              <button
                type="button"
                onClick={() => setPlayingId(isPlaying ? null : reel.id)}
                aria-label={isPlaying ? "Pause reel preview" : "Play reel preview"}
                className="absolute inset-0 flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`w-12 h-12 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg transition ${
                    isPlaying ? "opacity-0 group-hover:opacity-100" : "opacity-100"
                  }`}
                >
                  <Play className="w-5 h-5 fill-slate-900 ml-0.5" />
                </span>
              </button>

              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="rounded-full bg-black/45 backdrop-blur-xs px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {isPlaying ? "Playing preview" : "0:24 Reel"}
                </span>
                <button
                  type="button"
                  onClick={() => onReact(reel.id, "love")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold backdrop-blur-xs cursor-pointer ${
                    reel.viewerReaction
                      ? "bg-rose-500 text-white"
                      : "bg-black/45 text-white hover:bg-black/65"
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${reel.viewerReaction ? "fill-white" : ""}`} />
                  <span className="tabular-nums">{reel.reactionsCount}</span>
                </button>
              </div>

              <div className="absolute bottom-3 left-3 right-3 space-y-2 text-white">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/profile/${reel.author.handle}`}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <img
                      src={reel.author.avatarUrl}
                      alt={reel.author.displayName}
                      className="w-8 h-8 rounded-full object-cover border border-white/60"
                    />
                    <span className="text-xs font-bold truncate">@{reel.author.handle}</span>
                  </Link>
                  <FollowButton
                    targetId={reel.author.id}
                    targetName={reel.author.displayName}
                    size="xs"
                    source="reels"
                  />
                </div>
                <p className="text-xs text-white/90 line-clamp-2">{reel.content}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MarketplaceView({
  listings,
  subscription,
  currency,
  onToggleSubscription,
  onCreateListing,
}: {
  listings: ListingDTO[];
  subscription: SubscriptionDTO;
  currency: CurrencyCode;
  onToggleSubscription: (action: "activate" | "cancel") => Promise<void>;
  onCreateListing: (payload: {
    title: string;
    description: string;
    priceUsd: number;
    category: string;
    imageUrl: string;
  }) => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priceUsd, setPriceUsd] = useState("45");
  const [category, setCategory] = useState("Home & Craft");
  const [imageUrl, setImageUrl] = useState("/images/post-studio.jpg");
  const [busy, setBusy] = useState(false);

  const isActive = subscription?.status === "active";

  const submitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreateListing({
        title,
        description,
        priceUsd: Number(priceUsd) || 25,
        category,
        imageUrl,
      });
      setTitle("");
      setDescription("");
      setPriceUsd("45");
      setShowForm(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="ft-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <Store className="w-3 h-3" />
            <span>Verified Creator Space · {formatMoney(3200, currency)}/month</span>
          </div>
          <h2 className="text-base font-bold ft-ink">Finetroubles Marketplace</h2>
          <p className="text-xs ft-ink-muted">
            Verified members rent a dedicated shop space for {formatMoney(3200, currency)}/month
            with zero listing clutter.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isActive ? (
            <>
              <button
                type="button"
                onClick={() => setShowForm((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>List Item</span>
              </button>
              <button
                type="button"
                onClick={() => void onToggleSubscription("cancel")}
                className="rounded-full border ft-border px-3 py-2 text-xs font-semibold ft-ink-secondary hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                Pause Space
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void onToggleSubscription("activate")}
              className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
            >
              Rent Space · {formatMoney(3200, currency)}/mo
            </button>
          )}
        </div>
      </div>

      {showForm ? (
        <form onSubmit={(e) => void submitListing(e)} className="ft-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold ft-ink">Add Marketplace Item</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Item title"
              required
              className="rounded-xl border ft-border px-3 py-2 text-sm ft-ink bg-transparent"
            />
            <input
              type="number"
              min="1"
              value={priceUsd}
              onChange={(e) => setPriceUsd(e.target.value)}
              placeholder="Price (USD)"
              required
              className="rounded-xl border ft-border px-3 py-2 text-sm ft-ink bg-transparent"
            />
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short honest description..."
            rows={2}
            required
            className="w-full rounded-xl border ft-border px-3 py-2 text-sm ft-ink bg-transparent"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border ft-border px-2.5 py-1.5 text-xs ft-ink bg-transparent"
              >
                <option>Home &amp; Craft</option>
                <option>Apparel</option>
                <option>Photography</option>
                <option>Shop Tools</option>
              </select>
              <select
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="rounded-lg border ft-border px-2.5 py-1.5 text-xs ft-ink bg-transparent"
              >
                <option value="/images/post-studio.jpg">Studio photo</option>
                <option value="/images/post-ceramics.jpg">Ceramics photo</option>
                <option value="/images/post-jacket.jpg">Jacket photo</option>
                <option value="/images/post-camera.jpg">Camera photo</option>
                <option value="/images/post-coffee.jpg">Coffee photo</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              {busy ? "Saving…" : "Publish"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {listings.map((item) => (
          <div key={item.id} className="ft-card rounded-2xl overflow-hidden flex flex-col">
            <div className="relative aspect-[16/10] bg-slate-100">
              <img
                src={item.imageUrl}
                alt={item.title}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-xs">
                {item.category}
              </span>
              <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/90 px-3 py-1 text-xs font-bold text-white tabular-nums">
                {formatMoney(item.priceCents, currency)}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold ft-ink">{item.title}</h3>
                <p className="text-xs ft-ink-muted mt-1">{item.description}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-3 border-t ft-border">
                <Link
                  href={`/profile/${item.seller.handle}`}
                  className="flex items-center gap-2 min-w-0"
                >
                  <img
                    src={item.seller.avatarUrl}
                    alt={item.seller.displayName}
                    className="w-7 h-7 rounded-full object-cover border ft-border"
                  />
                  <span className="text-xs font-semibold ft-ink truncate">
                    {item.seller.displayName}
                  </span>
                  <RoleBadge isVerified={item.seller.isVerified} role={item.seller.role} />
                </Link>
                <FollowButton
                  targetId={item.seller.id}
                  targetName={item.seller.displayName}
                  size="xs"
                  source="marketplace"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GroupsView({
  groups,
  onToggleGroup,
}: {
  groups: GroupDTO[];
  onToggleGroup: (groupId: string) => Promise<void>;
}) {
  return (
    <div className="space-y-4">
      <div className="ft-card rounded-2xl p-5">
        <h2 className="text-base font-bold ft-ink flex items-center gap-2">
          <Users className="w-4 h-4 text-[#2563EB]" />
          <span>Groups</span>
        </h2>
        <p className="text-xs ft-ink-muted mt-0.5">
          Join topic spaces for indie makers, shop owners, and reels creators.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {groups.map((g) => (
          <div key={g.id} className="ft-card rounded-2xl overflow-hidden flex flex-col sm:flex-row">
            <img
              src={g.coverUrl}
              alt={g.name}
              className="w-full sm:w-44 h-36 sm:h-auto object-cover shrink-0"
            />
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-[#2563EB]">{g.category}</span>
                  <h3 className="text-sm font-bold ft-ink">{g.name}</h3>
                  <p className="text-xs ft-ink-muted mt-1">{g.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onToggleGroup(g.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer shrink-0 transition ${
                    g.isJoined
                      ? "border ft-border bg-white text-slate-800 hover:bg-slate-50"
                      : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                  }`}
                >
                  {g.isJoined ? "Joined" : "Join"}
                </button>
              </div>
              <div className="text-xs ft-ink-muted tabular-nums">{g.membersCount} members</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MessagesView({
  viewerId,
  members,
  messages,
  initialPeerId,
  onSendMessage,
}: {
  viewerId: string | null;
  members: SafeUser[];
  messages: MessageDTO[];
  initialPeerId?: string;
  onSendMessage: (
    receiverId: string,
    content: string,
    messageType: "text" | "audio_call" | "video_call"
  ) => Promise<void>;
}) {
  const peers = members.filter((m) => m.id !== viewerId);
  const [peerId, setPeerId] = useState(initialPeerId || "usr-vanessa");
  const [draft, setDraft] = useState("");
  const [activeCall, setActiveCall] = useState<"audio" | "video" | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const peer = peers.find((p) => p.id === peerId) ?? peers[0];
  const thread = messages.filter(
    (m) =>
      (m.senderId === viewerId && m.receiverId === peer?.id) ||
      (m.senderId === peer?.id && m.receiverId === viewerId)
  );

  const speak = (text: string) => {
    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !peer) return;
    const text = draft.trim();
    setDraft("");
    await onSendMessage(peer.id, text, "text");
    if (peer.role === "bot") {
      speak("Reply sent from " + peer.displayName);
    }
  };

  const startCall = async (kind: "audio" | "video") => {
    if (!peer) return;
    setActiveCall(kind);
    await onSendMessage(
      peer.id,
      kind === "audio" ? "Started an audio call" : "Started a video call",
      kind === "audio" ? "audio_call" : "video_call"
    );
  };

  return (
    <div className="ft-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[220px_1fr] min-h-[500px]">
      <div className="border-b md:border-b-0 md:border-r ft-border p-2.5 space-y-1 overflow-x-auto md:overflow-y-auto flex md:block gap-1.5">
        {peers.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPeerId(p.id);
              setActiveCall(null);
            }}
            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer shrink-0 md:w-full ${
              peer?.id === p.id ? "bg-blue-50 text-blue-950" : "hover:bg-slate-50"
            }`}
          >
            <img
              src={p.avatarUrl}
              alt={p.displayName}
              className="w-8 h-8 rounded-full object-cover border ft-border shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold truncate flex items-center gap-1">
                <span>{p.displayName}</span>
                {p.role === "bot" ? <Bot className="w-3 h-3 text-indigo-600" /> : null}
              </div>
              <div className="text-[11px] text-slate-500 truncate">@{p.handle}</div>
            </div>
          </button>
        ))}
      </div>

      {peer ? (
        <div className="flex flex-col h-[500px]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b ft-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={peer.avatarUrl}
                alt={peer.displayName}
                className="w-9 h-9 rounded-full object-cover border ft-border"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold ft-ink flex items-center gap-1 truncate">
                  <span>{peer.displayName}</span>
                  <RoleBadge isVerified={peer.isVerified} role={peer.role} />
                </div>
                <div className="text-[11px] text-emerald-600 font-medium">
                  {peer.role === "bot" ? "Auto-support online" : "Active recently"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {peer.role === "bot" ? (
                <button
                  type="button"
                  onClick={() => setVoiceEnabled((v) => !v)}
                  title="Toggle voice replies"
                  className={`rounded-full p-2 border cursor-pointer transition ${
                    voiceEnabled
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                      : "ft-border ft-ink-muted hover:bg-slate-50"
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void startCall("audio")}
                title="Start audio call"
                className="rounded-full p-2 border ft-border ft-ink-secondary hover:bg-slate-50 cursor-pointer"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void startCall("video")}
                title="Start video call"
                className="rounded-full p-2 border ft-border ft-ink-secondary hover:bg-slate-50 cursor-pointer"
              >
                <Video className="w-4 h-4" />
              </button>
              <FollowButton targetId={peer.id} targetName={peer.displayName} size="xs" source="chat" />
            </div>
          </div>

          {activeCall ? (
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between text-xs">
              <span>
                {activeCall === "video" ? "Video call preview" : "Audio call preview"} with{" "}
                <strong>{peer.displayName}</strong> — connecting…
              </span>
              <button
                type="button"
                onClick={() => setActiveCall(null)}
                className="rounded-full bg-rose-500 px-3 py-1 font-semibold hover:bg-rose-600 cursor-pointer"
              >
                End
              </button>
            </div>
          ) : null}

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {thread.length === 0 ? (
              <div className="text-center text-xs ft-ink-muted py-12">
                Say hello to {peer.displayName}!
                {peer.role === "bot" ? ' Try asking: "How does the Follow button work?"' : ""}
              </div>
            ) : (
              thread.map((msg) => {
                const mine = msg.senderId === viewerId;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        msg.messageType !== "text"
                          ? "bg-amber-50 text-amber-900 border border-amber-200 font-medium"
                          : mine
                            ? "bg-[#2563EB] text-white"
                            : "ft-surface-muted border ft-border ft-ink"
                      }`}
                    >
                      <p>{msg.content}</p>
                      <div
                        className={`text-[10px] mt-1 ${
                          mine && msg.messageType === "text" ? "text-blue-100" : "ft-ink-muted"
                        }`}
                      >
                        {formatRelativeTime(msg.createdAt)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={(e) => void handleSend(e)} className="p-3 border-t ft-border flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${peer.displayName}...`}
              className="flex-1 rounded-full border ft-border px-4 py-2 text-xs ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function GiftsView({
  viewerId,
  members,
  gifts,
  currency,
  onSendGift,
}: {
  viewerId: string | null;
  members: SafeUser[];
  gifts: GiftDTO[];
  currency: CurrencyCode;
  onSendGift: (payload: {
    recipientId: string;
    kind: "donation" | "gift_card";
    amountUsd: number;
    note: string;
  }) => Promise<void>;
}) {
  const recipients = members.filter((m) => m.id !== viewerId && m.role !== "bot");
  const [recipientId, setRecipientId] = useState(recipients[0]?.id ?? "usr-maya");
  const [kind, setKind] = useState<"gift_card" | "donation">("gift_card");
  const [amountUsd, setAmountUsd] = useState(25);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSendGift({ recipientId, kind, amountUsd, note });
      setNote("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void handleSubmit(e)} className="ft-card rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold ft-ink flex items-center gap-2">
          <Gift className="w-4 h-4 text-amber-500" />
          <span>Donations &amp; Gift Cards</span>
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["gift_card", "Gift Card"],
              ["donation", "Creator Tip"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-xl border py-2 text-xs font-bold cursor-pointer ${
                kind === k
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "ft-border ft-ink-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            className="rounded-xl border ft-border px-3 py-2 text-xs font-semibold ft-ink bg-transparent"
          >
            {recipients.map((r) => (
              <option key={r.id} value={r.id}>
                {r.displayName} (@{r.handle})
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            {[10, 25, 50, 100].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountUsd(amt)}
                className={`flex-1 rounded-xl border py-2 text-xs font-bold tabular-nums cursor-pointer ${
                  amountUsd === amt
                    ? "bg-[#2563EB] text-white border-[#2563EB]"
                    : "ft-border ft-ink-secondary"
                }`}
              >
                {formatMoney(amt * 100, currency)}
              </button>
            ))}
          </div>
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a friendly note (optional)"
          className="w-full rounded-xl border ft-border px-3.5 py-2 text-xs ft-ink bg-transparent"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
        >
          {busy
            ? "Sending…"
            : `Send ${formatMoney(amountUsd * 100, currency)} ${
                kind === "gift_card" ? "Gift Card" : "Donation"
              }`}
        </button>
      </form>

      <div className="ft-card rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold ft-ink">Recent Support</h3>
        <div className="divide-y ft-border">
          {gifts.map((g) => (
            <div key={g.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold ft-ink">{g.senderName}</span> sent{" "}
                <span className="font-bold text-amber-600 tabular-nums">
                  {formatMoney(g.amountCents, currency)}
                </span>{" "}
                ({g.kind === "gift_card" ? "gift card" : "donation"}) to{" "}
                <span className="font-bold ft-ink">{g.recipientName}</span>
                {g.note ? <p className="ft-ink-muted mt-0.5">&ldquo;{g.note}&rdquo;</p> : null}
              </div>
              <span className="text-[11px] ft-ink-muted whitespace-nowrap">
                {formatRelativeTime(g.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function StudioAndThemesView({
  theme,
  onChangeTheme,
}: {
  theme: ThemeMode;
  onChangeTheme: (t: ThemeMode) => Promise<void>;
}) {
  const [wordmark, setWordmark] = useState("Finetroubles");
  const [accent, setAccent] = useState("#2563EB");

  return (
    <div className="space-y-4">
      <div className="ft-card rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold ft-ink flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#2563EB]" />
          <span>Logo &amp; Wordmark Studio</span>
        </h2>
        <div className="rounded-2xl border ft-border ft-surface-muted p-8 flex items-center justify-center">
          <BrandMark size={44} accentColor={accent} wordmarkText={wordmark || "Finetroubles"} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={wordmark}
            onChange={(e) => setWordmark(e.target.value)}
            className="flex-1 min-w-[180px] rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent"
          />
          <div className="flex items-center gap-2">
            {["#2563EB", "#10B981", "#F43F5E", "#F59E0B", "#111827"].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setAccent(hex)}
                aria-label={`Set logo color ${hex}`}
                className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer border-2 border-white shadow-sm"
                style={{ backgroundColor: hex }}
              >
                {accent === hex ? <Check className="w-3.5 h-3.5 text-white" /> : null}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="ft-card rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold ft-ink">App Theme</h3>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ["daylight", "Daylight", "#F4F5F7", "#FFFFFF"],
              ["sand", "Warm Sand", "#F6F2EA", "#FFFDF9"],
              ["midnight", "Midnight", "#0F172A", "#1E293B"],
            ] as const
          ).map(([id, label, bg, card]) => (
            <button
              key={id}
              type="button"
              onClick={() => void onChangeTheme(id)}
              className={`rounded-xl border p-3 text-left cursor-pointer transition ${
                theme === id ? "border-[#2563EB] ring-2 ring-blue-500/30" : "ft-border"
              }`}
            >
              <div
                className="h-12 rounded-lg border border-black/10 p-2 mb-2 flex items-end"
                style={{ backgroundColor: bg }}
              >
                <div className="w-full h-5 rounded" style={{ backgroundColor: card }} />
              </div>
              <div className="text-xs font-bold ft-ink">{label}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminAndMapView({
  members,
  currency,
}: {
  members: SafeUser[];
  currency: CurrencyCode;
}) {
  const staff = members.filter((m) => m.role === "admin" || m.role === "moderator");
  const pins = [
    { city: "Austin", x: 24, y: 45, count: 14 },
    { city: "Portland", x: 16, y: 34, count: 9 },
    { city: "Brooklyn", x: 30, y: 38, count: 19 },
    { city: "Toronto", x: 28, y: 33, count: 11 },
    { city: "Lisbon", x: 47, y: 40, count: 8 },
    { city: "Mumbai", x: 69, y: 52, count: 16 },
  ];

  return (
    <div className="space-y-4">
      <FollowIntegrityPanel members={members} />

      <RentRequestsPanel currency={currency} />

      <div className="ft-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold ft-ink flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-[#2563EB]" />
            <span>Live Visitor Map</span>
          </h3>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            77 visitors online
          </span>
        </div>
        <div className="relative rounded-xl border ft-border bg-sky-50/70 h-52 overflow-hidden">
          <svg viewBox="0 0 100 60" className="w-full h-full opacity-55" aria-hidden="true">
            <path d="M8,18 Q20,10 34,20 Q36,34 26,48 Q16,44 10,30 Z" fill="#CBD5E1" />
            <path d="M44,18 Q56,14 64,26 Q60,46 50,52 Q43,40 44,18 Z" fill="#CBD5E1" />
            <path d="M62,22 Q78,16 90,28 Q86,44 74,48 Q64,40 62,22 Z" fill="#CBD5E1" />
            <path d="M76,46 Q86,44 90,54 Q80,58 74,52 Z" fill="#CBD5E1" />
          </svg>
          {pins.map((pin) => (
            <div
              key={pin.city}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
            >
              <span className="w-3 h-3 rounded-full bg-[#2563EB] ring-4 ring-blue-500/25" />
              <span className="mt-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs whitespace-nowrap">
                {pin.city} · {pin.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="ft-card rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold ft-ink flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-500" />
          <span>Admins &amp; Moderators</span>
        </h3>
        <div className="space-y-2">
          {staff.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-xl border ft-border p-3"
            >
              <div className="flex items-center gap-3">
                <img
                  src={s.avatarUrl}
                  alt={s.displayName}
                  className="w-9 h-9 rounded-full object-cover border ft-border"
                />
                <div>
                  <div className="text-xs font-bold ft-ink flex items-center gap-1.5">
                    <span>{s.displayName}</span>
                    <RoleBadge isVerified={s.isVerified} role={s.role} showText />
                  </div>
                  <div className="text-[11px] ft-ink-muted">
                    @{s.handle} · {s.role}
                  </div>
                </div>
              </div>
              <FollowButton targetId={s.id} targetName={s.displayName} size="xs" source="admin" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
