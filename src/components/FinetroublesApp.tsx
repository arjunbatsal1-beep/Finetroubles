"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bot,
  CheckCircle2,
  Film,
  Gift,
  Home,
  Image as ImageIcon,
  MessageSquare,
  Palette,
  Search,
  Shield,
  ShieldCheck,
  Store,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import type {
  BootstrapPayload,
  GroupDTO,
  ListingDTO,
  MessageDTO,
  NotificationDTO,
  PostDTO,
  StoryDTO,
  SubscriptionDTO,
  GiftDTO,
} from "@/lib/bootstrap";
import {
  CURRENCIES,
  LABELS,
  LOCALES,
  formatMoney,
  formatRelativeTime,
  type CurrencyCode,
  type LocaleCode,
  type ThemeMode,
} from "@/lib/i18n";
import { BrandMark } from "./BrandMark";
import { RoleBadge } from "./RoleBadge";
import { FollowProvider, useFollow } from "./FollowProvider";
import { FollowButton } from "./FollowButton";
import { PostCard } from "./PostCard";
import { FollowListModal } from "./FollowListModal";
import { FollowIntegrityPanel } from "./FollowIntegrityPanel";
import { AuthModal } from "./AuthModal";
import { FlowyAssistant } from "./assistant/FlowyAssistant";
import {
  AdminAndMapView,
  GiftsView,
  GroupsView,
  MarketplaceView,
  MessagesView,
  PeopleDirectoryView,
  ReelsView,
  StudioAndThemesView,
} from "./SecondaryViews";

type NavView =
  | "feed"
  | "people"
  | "reels"
  | "marketplace"
  | "groups"
  | "messages"
  | "gifts"
  | "studio"
  | "admin";

type ToastState = { id: number; message: string; tone: "info" | "success" | "error" } | null;

const MEDIA_PRESETS = [
  { label: "No photo", url: "" },
  { label: "Ceramics", url: "/images/post-ceramics.jpg" },
  { label: "Pop-up Shop", url: "/images/post-studio.jpg" },
  { label: "Denim Jacket", url: "/images/post-jacket.jpg" },
  { label: "Morning Coffee", url: "/images/post-coffee.jpg" },
  { label: "Film Camera", url: "/images/post-camera.jpg" },
];

export function FinetroublesApp({ initialData }: { initialData: BootstrapPayload }) {
  const [viewer, setViewer] = useState<SafeUser | null>(initialData.viewer);
  const [members, setMembers] = useState<SafeUser[]>(initialData.members);
  const [stories] = useState<StoryDTO[]>(initialData.stories);
  const [posts, setPosts] = useState<PostDTO[]>(initialData.posts);
  const [listings, setListings] = useState<ListingDTO[]>(initialData.listings);
  const [groups, setGroups] = useState<GroupDTO[]>(initialData.groups);
  const [messages, setMessages] = useState<MessageDTO[]>(initialData.messages);
  const [gifts, setGifts] = useState<GiftDTO[]>(initialData.gifts);
  const [notifications, setNotifications] = useState<NotificationDTO[]>(
    initialData.notifications
  );
  const [subscription, setSubscription] = useState<SubscriptionDTO>(initialData.subscription);
  const [followBootstrap, setFollowBootstrap] = useState(initialData.followIntegrity);

  const [currency, setCurrency] = useState<CurrencyCode>(
    (initialData.viewer?.preferredCurrency as CurrencyCode) || "USD"
  );
  const [locale, setLocale] = useState<LocaleCode>(
    (initialData.viewer?.preferredLocale as LocaleCode) || "en"
  );
  const [theme, setTheme] = useState<ThemeMode>(
    (initialData.viewer?.preferredTheme as ThemeMode) || "daylight"
  );

  const [toast, setToast] = useState<ToastState>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const showToast = useCallback(
    (message: string, tone: "info" | "success" | "error" = "info") => {
      const id = Date.now();
      setToast({ id, message, tone });
      setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 3200);
    },
    []
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const reloadBootstrap = useCallback(
    async (toastMessage?: string) => {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      const data = await res.json();
      if (!data.ok) return;
      setViewer(data.viewer);
      setMembers(data.members);
      setPosts(data.posts);
      setListings(data.listings);
      setGroups(data.groups);
      setMessages(data.messages);
      setGifts(data.gifts);
      setNotifications(data.notifications);
      setSubscription(data.subscription);
      setFollowBootstrap(data.followIntegrity);
      if (data.viewer?.preferredCurrency) setCurrency(data.viewer.preferredCurrency);
      if (data.viewer?.preferredLocale) setLocale(data.viewer.preferredLocale);
      if (data.viewer?.preferredTheme) setTheme(data.viewer.preferredTheme);
      if (toastMessage) showToast(toastMessage, "success");
    },
    [showToast]
  );

  const savePreference = async (patch: {
    preferredCurrency?: CurrencyCode;
    preferredLocale?: LocaleCode;
    preferredTheme?: ThemeMode;
  }) => {
    if (patch.preferredCurrency) setCurrency(patch.preferredCurrency);
    if (patch.preferredLocale) setLocale(patch.preferredLocale);
    if (patch.preferredTheme) setTheme(patch.preferredTheme);
    await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => {});
  };

  return (
    <FollowProvider
      key={viewer?.id ?? "guest"}
      viewerId={viewer?.id ?? null}
      locale={locale}
      initialFollowingIds={followBootstrap.followingIds}
      initialCounts={followBootstrap.counts}
      initialIntegrity={{
        totalFollowRows: followBootstrap.totalFollowRows,
        duplicatePairs: followBootstrap.duplicatePairs,
        uniqueConstraintActive: followBootstrap.uniqueConstraintActive,
        noSelfFollowActive: followBootstrap.noSelfFollowActive,
        recentLogs: followBootstrap.recentLogs,
      }}
      onToast={showToast}
      onRequireAuth={() => setAuthModalOpen(true)}
    >
      <WorkspaceShell
        viewer={viewer}
        members={members}
        stories={stories}
        posts={posts}
        setPosts={setPosts}
        listings={listings}
        setListings={setListings}
        groups={groups}
        setGroups={setGroups}
        messages={messages}
        setMessages={setMessages}
        gifts={gifts}
        setGifts={setGifts}
        notifications={notifications}
        setNotifications={setNotifications}
        subscription={subscription}
        setSubscription={setSubscription}
        currency={currency}
        locale={locale}
        theme={theme}
        onSavePreference={savePreference}
        onOpenAuth={() => setAuthModalOpen(true)}
        onToast={showToast}
      />

      {authModalOpen ? (
        <AuthModal
          viewer={viewer}
          members={members}
          onClose={() => setAuthModalOpen(false)}
          onAuthChanged={reloadBootstrap}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="toast-banner"
          className={`fixed bottom-16 md:bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-semibold shadow-lg border flex items-center gap-2 whitespace-nowrap max-w-[92vw] truncate ${
            toast.tone === "success"
              ? "bg-slate-900 text-white border-slate-700"
              : toast.tone === "error"
                ? "bg-rose-600 text-white border-rose-500"
                : "bg-white text-slate-900 border-slate-200"
          }`}
        >
          {toast.tone === "success" ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : null}
          <span className="truncate">{toast.message}</span>
        </div>
      ) : null}
    </FollowProvider>
  );
}

function WorkspaceShell({
  viewer,
  members,
  stories,
  posts,
  setPosts,
  listings,
  setListings,
  groups,
  setGroups,
  messages,
  setMessages,
  gifts,
  setGifts,
  notifications,
  setNotifications,
  subscription,
  setSubscription,
  currency,
  locale,
  theme,
  onSavePreference,
  onOpenAuth,
  onToast,
}: {
  viewer: SafeUser | null;
  members: SafeUser[];
  stories: StoryDTO[];
  posts: PostDTO[];
  setPosts: React.Dispatch<React.SetStateAction<PostDTO[]>>;
  listings: ListingDTO[];
  setListings: React.Dispatch<React.SetStateAction<ListingDTO[]>>;
  groups: GroupDTO[];
  setGroups: React.Dispatch<React.SetStateAction<GroupDTO[]>>;
  messages: MessageDTO[];
  setMessages: React.Dispatch<React.SetStateAction<MessageDTO[]>>;
  gifts: GiftDTO[];
  setGifts: React.Dispatch<React.SetStateAction<GiftDTO[]>>;
  notifications: NotificationDTO[];
  setNotifications: React.Dispatch<React.SetStateAction<NotificationDTO[]>>;
  subscription: SubscriptionDTO;
  setSubscription: React.Dispatch<React.SetStateAction<SubscriptionDTO>>;
  currency: CurrencyCode;
  locale: LocaleCode;
  theme: ThemeMode;
  onSavePreference: (patch: {
    preferredCurrency?: CurrencyCode;
    preferredLocale?: LocaleCode;
    preferredTheme?: ThemeMode;
  }) => Promise<void>;
  onOpenAuth: () => void;
  onToast: (message: string, tone?: "info" | "success" | "error") => void;
}) {
  const { isFollowing, getFollowersCount, getFollowingCount, integrity } = useFollow();
  const t = LABELS[locale] ?? LABELS.en;

  const [view, setView] = useState<NavView>("feed");
  const [feedFilter, setFeedFilter] = useState<"all" | "following" | "shop">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Close the notifications dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);
  const [activeStory, setActiveStory] = useState<StoryDTO | null>(null);
  const [followModal, setFollowModal] = useState<{
    userId: string;
    displayName: string;
    tab: "followers" | "following";
  } | null>(null);
  const [chatPeerId, setChatPeerId] = useState<string>("usr-vanessa");

  // A profile page can ask the app to open a chat with a specific member.
  useEffect(() => {
    try {
      const peer = window.localStorage.getItem("ft-open-chat");
      if (peer) {
        window.localStorage.removeItem("ft-open-chat");
        setChatPeerId(peer);
        setView("messages");
      }
    } catch {
      /* localStorage unavailable */
    }
  }, []);
  const [showTestDrawer, setShowTestDrawer] = useState(false);

  // Composer state
  const [postContent, setPostContent] = useState("");
  const [postMediaUrl, setPostMediaUrl] = useState("");
  const [postPrice, setPostPrice] = useState("");
  const [posting, setPosting] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return members.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.handle.toLowerCase().includes(q) ||
        m.bio.toLowerCase().includes(q)
    );
  }, [members, searchQuery]);

  const suggestedMembers = useMemo(
    () => members.filter((m) => m.id !== viewer?.id && m.role !== "bot").slice(0, 5),
    [members, viewer?.id]
  );

  const bots = useMemo(() => members.filter((m) => m.role === "bot"), [members]);

  const visiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (feedFilter === "following") {
        return p.authorId === viewer?.id || isFollowing(p.authorId);
      }
      if (feedFilter === "shop") {
        return Boolean(p.listingPriceCents);
      }
      return true;
    });
  }, [posts, feedFilter, viewer?.id, isFollowing]);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewer) {
      onToast("Please sign in to post.", "info");
      onOpenAuth();
      return;
    }
    if (!postContent.trim() || posting) return;
    setPosting(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: postContent.trim(),
          mediaUrl: postMediaUrl || null,
          mediaType: postMediaUrl ? "image" : null,
          listingPriceUsd: postPrice ? Number(postPrice) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        onToast(data.error ?? "Could not publish post.", "error");
        return;
      }
      setPosts((prev) => [data.post, ...prev]);
      setPostContent("");
      setPostMediaUrl("");
      setPostPrice("");
      onToast("Post published!", "success");
    } finally {
      setPosting(false);
    }
  };

  const handleReact = async (postId: string, type: "like" | "love" | "fire") => {
    if (!viewer) {
      onToast("Sign in to react to posts.", "info");
      onOpenAuth();
      return;
    }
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
          ? {
              ...p,
              reactionsCount: data.reactionsCount,
              viewerReaction: data.viewerReaction,
            }
          : p
      )
    );
  };

  const handleComment = async (postId: string, content: string) => {
    if (!viewer) {
      onToast("Sign in to reply.", "info");
      onOpenAuth();
      return;
    }
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      onToast(data.error ?? "Could not save comment.", "error");
      return;
    }
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              commentsCount: data.commentsCount,
              comments: [...p.comments, data.comment],
            }
          : p
      )
    );
  };

  const handleToggleSubscription = async (action: "activate" | "cancel") => {
    if (!viewer) {
      onOpenAuth();
      return;
    }
    const res = await fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return;
    setSubscription(data.subscription);
    onToast(
      action === "activate"
        ? "Verified Marketplace Space activated ($32/month)!"
        : "Marketplace Space paused.",
      "success"
    );
  };

  const handleCreateListing = async (payload: {
    title: string;
    description: string;
    priceUsd: number;
    category: string;
    imageUrl: string;
  }) => {
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      onToast(data.error ?? "Could not add item.", "error");
      return;
    }
    setListings((prev) => [data.listing, ...prev]);
    onToast("Item listed in Marketplace!", "success");
  };

  const handleToggleGroup = async (groupId: string) => {
    if (!viewer) {
      onOpenAuth();
      return;
    }
    const res = await fetch("/api/groups/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ groupId }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return;
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, isJoined: data.isJoined, membersCount: data.membersCount }
          : g
      )
    );
    onToast(data.isJoined ? "Joined group!" : "Left group.", "info");
  };

  const handleSendMessage = async (
    receiverId: string,
    content: string,
    messageType: "text" | "audio_call" | "video_call"
  ) => {
    if (!viewer) {
      onOpenAuth();
      return;
    }
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiverId, content, messageType }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) return;
    setMessages((prev) => [...prev, ...data.messages]);
  };

  const handleSendGift = async (payload: {
    recipientId: string;
    kind: "donation" | "gift_card";
    amountUsd: number;
    note: string;
  }) => {
    if (!viewer) {
      onOpenAuth();
      return;
    }
    const res = await fetch("/api/gifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      onToast(data.error ?? "Could not send gift.", "error");
      return;
    }
    setGifts((prev) => [data.gift, ...prev]);
    onToast("Gift sent! Thank you for supporting creators.", "success");
  };

  const markNotificationsRead = async () => {
    setNotifOpen((o) => !o);
    if (unreadCount > 0) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await fetch("/api/notifications/read", { method: "POST" }).catch(() => {});
    }
  };

  const primaryTabs: Array<{ id: NavView; label: string; icon: React.ReactNode }> = [
    { id: "feed", label: t.feed, icon: <Home className="w-4 h-4" /> },
    { id: "reels", label: t.reels, icon: <Film className="w-4 h-4" /> },
    { id: "marketplace", label: t.shop, icon: <Store className="w-4 h-4" /> },
    { id: "groups", label: t.groups, icon: <Users className="w-4 h-4" /> },
    { id: "messages", label: t.chat, icon: <MessageSquare className="w-4 h-4" /> },
  ];

  const sidebarItems: Array<{
    id: NavView;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    { id: "feed", label: "Newsfeed", icon: <Home className="w-4 h-4" /> },
    { id: "people", label: "People & Follow", icon: <UserCheck className="w-4 h-4" />, badge: "Fixed" },
    { id: "reels", label: "Reels", icon: <Film className="w-4 h-4" /> },
    {
      id: "marketplace",
      label: "Marketplace",
      icon: <Store className="w-4 h-4" />,
      badge: `${formatMoney(3200, currency)}`,
    },
    { id: "groups", label: "Groups", icon: <Users className="w-4 h-4" /> },
    { id: "messages", label: "Messages & Calls", icon: <MessageSquare className="w-4 h-4" /> },
    { id: "gifts", label: "Gifts & Donations", icon: <Gift className="w-4 h-4" /> },
    { id: "studio", label: "Studio & Themes", icon: <Palette className="w-4 h-4" /> },
    { id: "admin", label: "Admin & Map", icon: <Shield className="w-4 h-4" /> },
  ];

  const viewerFollowers = viewer ? getFollowersCount(viewer.id, viewer.followersCount) : 0;
  const viewerFollowing = viewer ? getFollowingCount(viewer.id, viewer.followingCount) : 0;

  return (
    <div className="min-h-screen flex flex-col pb-16 md:pb-8">
      {/* Top Bar */}
      <header
        className="sticky top-0 z-30 h-16 border-b ft-border backdrop-blur-md"
        style={{ backgroundColor: "var(--ft-header)" }}
      >
        <div className="max-w-[1280px] mx-auto h-full px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setView("feed")}
              className="cursor-pointer focus:outline-none"
            >
              <BrandMark size={32} compact />
            </button>

            <div className="relative hidden sm:block w-44 lg:w-56">
              <Search className="w-3.5 h-3.5 ft-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder={t.searchPlaceholder}
                className="w-full h-9 rounded-full ft-surface-muted border ft-border pl-8 pr-3 text-xs ft-ink focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {searchFocused && searchQuery.trim().length > 0 ? (
                <div className="absolute left-0 right-0 top-11 ft-card rounded-2xl shadow-xl overflow-hidden z-40 min-w-[260px]">
                  {searchMatches.length === 0 ? (
                    <div className="p-4 text-xs ft-ink-muted text-center">No members found.</div>
                  ) : (
                    searchMatches.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-slate-50"
                      >
                        <Link
                          href={`/profile/${m.handle}`}
                          className="flex items-center gap-2.5 min-w-0"
                        >
                          <img
                            src={m.avatarUrl}
                            alt={m.displayName}
                            className="w-8 h-8 rounded-full object-cover border ft-border"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {m.displayName}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">@{m.handle}</div>
                          </div>
                        </Link>
                        <FollowButton
                          targetId={m.id}
                          targetName={m.displayName}
                          size="xs"
                          source="search"
                        />
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 rounded-full ft-surface-muted border ft-border p-1 shrink-0"
          >
            {primaryTabs.map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                    active
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "ft-ink-secondary hover:text-[#2563EB]"
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) =>
                void onSavePreference({ preferredCurrency: e.target.value as CurrencyCode })
              }
              className="h-8 rounded-full border ft-border ft-surface-muted px-2 text-[11px] font-bold ft-ink cursor-pointer"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Language"
              value={locale}
              onChange={(e) =>
                void onSavePreference({ preferredLocale: e.target.value as LocaleCode })
              }
              className="hidden sm:block h-8 rounded-full border ft-border ft-surface-muted px-2 text-[11px] font-bold ft-ink cursor-pointer"
            >
              {LOCALES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => void markNotificationsRead()}
                aria-label={notifOpen ? "Close notifications" : "Open notifications"}
                aria-expanded={notifOpen}
                className={`relative w-9 h-9 rounded-full border ft-surface-muted flex items-center justify-center transition cursor-pointer ${
                  notifOpen
                    ? "border-blue-300 bg-blue-50 text-[#2563EB]"
                    : "ft-border ft-ink-secondary hover:text-[#2563EB]"
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 ? (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
                ) : null}
              </button>

              {notifOpen ? (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="absolute right-0 top-11 w-[min(20rem,calc(100vw-1.5rem))] ft-card rounded-2xl shadow-xl overflow-hidden z-40"
                >
                  <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b ft-border">
                    <div>
                      <span className="block text-xs font-bold ft-ink">Notifications</span>
                      <span className="block text-[10px] ft-ink-muted">
                        {unreadCount > 0 ? `${unreadCount} new` : "All caught up"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => void markNotificationsRead()}
                          className="rounded-full px-2 py-1 text-[10px] font-semibold text-[#2563EB] transition hover:bg-blue-50 cursor-pointer"
                        >
                          Mark all read
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Close notifications"
                        title="Close notifications"
                        className="inline-flex h-7 items-center gap-1 rounded-full border ft-border bg-white px-2.5 text-[10px] font-bold ft-ink-secondary transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Close</span>
                      </button>
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto overscroll-contain divide-y ft-border">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs ft-ink-muted">No alerts yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="flex items-start gap-2.5 px-4 py-3 text-xs">
                          <img
                            src={n.actorAvatar}
                            alt={n.actorName}
                            className="w-7 h-7 rounded-full object-cover border ft-border shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="ft-ink leading-snug">{n.message}</p>
                            <span className="text-[10px] ft-ink-muted">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                          {!n.isRead && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
                        </div>
                      ))
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      setView("messages");
                    }}
                    className="block w-full border-t ft-border px-4 py-2.5 text-center text-[11px] font-semibold ft-ink-secondary transition hover:bg-slate-50 cursor-pointer"
                  >
                    Open messages
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={onOpenAuth}
              data-testid="account-menu-btn"
              className="inline-flex items-center gap-2 h-9 rounded-full border ft-border ft-surface-muted pl-1 pr-3 hover:border-blue-300 cursor-pointer shrink-0 transition"
            >
              {viewer ? (
                <>
                  <img
                    src={viewer.avatarUrl}
                    alt={viewer.displayName}
                    className="w-7 h-7 rounded-full object-cover"
                  />
                  <span className="hidden xl:inline text-xs font-bold ft-ink whitespace-nowrap">
                    {viewer.displayName.split(" ")[0]}
                  </span>
                </>
              ) : (
                <span className="pl-2 text-xs font-bold text-[#2563EB] whitespace-nowrap">
                  Sign In
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Column App Shell */}
      <div className="max-w-[1280px] w-full mx-auto px-3 sm:px-5 pt-5 grid grid-cols-1 md:grid-cols-[224px_minmax(0,1fr)] lg:grid-cols-[232px_minmax(0,1fr)_292px] gap-5 items-start">
        {/* Left Navigation Rail */}
        <aside className="hidden md:block sticky top-20 space-y-4">
          {viewer ? (
            <div className="ft-card rounded-2xl p-4 space-y-3">
              <Link href={`/profile/${viewer.handle}`} className="flex items-center gap-3 group">
                <img
                  src={viewer.avatarUrl}
                  alt={viewer.displayName}
                  className="w-11 h-11 rounded-full object-cover border ft-border shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-bold ft-ink truncate group-hover:text-[#2563EB]">
                      {viewer.displayName}
                    </span>
                    <RoleBadge isVerified={viewer.isVerified} role={viewer.role} />
                  </div>
                  <div className="text-xs ft-ink-muted truncate">@{viewer.handle}</div>
                </div>
              </Link>

              <div className="grid grid-cols-2 gap-2 pt-2.5 border-t ft-border text-center">
                <button
                  type="button"
                  onClick={() =>
                    setFollowModal({
                      userId: viewer.id,
                      displayName: viewer.displayName,
                      tab: "following",
                    })
                  }
                  className="rounded-xl ft-surface-muted py-1.5 hover:bg-blue-50 transition cursor-pointer"
                >
                  <div
                    data-testid="viewer-following-count"
                    className="text-sm font-extrabold ft-ink tabular-nums"
                  >
                    {viewerFollowing}
                  </div>
                  <div className="text-[11px] ft-ink-muted">Following</div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFollowModal({
                      userId: viewer.id,
                      displayName: viewer.displayName,
                      tab: "followers",
                    })
                  }
                  className="rounded-xl ft-surface-muted py-1.5 hover:bg-blue-50 transition cursor-pointer"
                >
                  <div
                    data-testid="viewer-followers-count"
                    className="text-sm font-extrabold ft-ink tabular-nums"
                  >
                    {viewerFollowers}
                  </div>
                  <div className="text-[11px] ft-ink-muted">Followers</div>
                </button>
              </div>
            </div>
          ) : (
            <div className="ft-card rounded-2xl p-4 space-y-2.5 text-center">
              <p className="text-xs font-semibold ft-ink">Sign in to follow creators</p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full rounded-full bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Sign In / Switch
              </button>
            </div>
          )}

          <nav aria-label="Workspace sections" className="ft-card rounded-2xl p-2 space-y-0.5">
            {sidebarItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer transition ${
                    active
                      ? "bg-blue-50 text-[#2563EB]"
                      : "ft-ink-secondary hover:bg-slate-100/80"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                        item.badge === "Fixed"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Center Main Feed / Active Workspace */}
        <main className="min-w-0 space-y-4">
          {view === "feed" ? (
            <>
              {/* Task 1 Compact Status & Instant Double-Tap Tester */}
              <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50 via-white to-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-[0_1px_2px_rgba(37,99,235,0.06)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                      <span>Task 1: Follow button fixed</span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 font-mono tabular-nums">
                        {integrity.duplicatePairs} duplicates
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Tap Follow → Following. Tap Following → Follow. Unique DB rule &amp; double-tap lock ON.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTestDrawer((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-blue-200 px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-blue-50 cursor-pointer shrink-0 transition"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{showTestDrawer ? "Hide Check" : "Test Double-Tap"}</span>
                </button>
              </div>

              {showTestDrawer ? <FollowIntegrityPanel members={members} compact /> : null}

              {/* Stories Strip */}
              <section aria-label="Stories" className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {stories.map((story) => (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => setActiveStory(story)}
                    className="relative w-[108px] h-[146px] rounded-2xl overflow-hidden shrink-0 group cursor-pointer border ft-border shadow-xs"
                  >
                    <img
                      src={story.mediaUrl}
                      alt={story.author.displayName}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/20" />
                    <img
                      src={story.author.avatarUrl}
                      alt=""
                      className="w-8 h-8 rounded-full object-cover absolute top-2.5 left-2.5 ring-2 ring-[#2563EB] border border-white"
                    />
                    <span className="absolute bottom-2 left-2 right-2 text-[11px] font-bold text-white truncate text-left">
                      {story.author.displayName.split(" ")[0]}
                    </span>
                  </button>
                ))}
              </section>

              {/* Compact Post Composer */}
              <form onSubmit={(e) => void handlePublishPost(e)} className="ft-card rounded-2xl p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <img
                    src={viewer?.avatarUrl ?? "/images/avatar-alex.jpg"}
                    alt=""
                    className="w-9 h-9 rounded-full object-cover border ft-border shrink-0 mt-0.5"
                  />
                  <textarea
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    placeholder={t.postPlaceholder}
                    rows={2}
                    className="flex-1 resize-none text-sm ft-ink bg-transparent focus:outline-none placeholder:text-slate-400"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t ft-border">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-full ft-surface-muted border ft-border px-2.5 py-1 text-xs ft-ink-secondary">
                      <ImageIcon className="w-3.5 h-3.5 text-[#2563EB]" />
                      <select
                        value={postMediaUrl}
                        onChange={(e) => setPostMediaUrl(e.target.value)}
                        className="bg-transparent text-xs font-medium ft-ink focus:outline-none cursor-pointer"
                      >
                        {MEDIA_PRESETS.map((p) => (
                          <option key={p.label} value={p.url}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={postPrice}
                      onChange={(e) => setPostPrice(e.target.value)}
                      placeholder="Price USD"
                      className="w-24 rounded-full ft-surface-muted border ft-border px-3 py-1 text-xs ft-ink focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={posting || !postContent.trim()}
                    className="rounded-full bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer transition"
                  >
                    {posting ? "Posting…" : t.postAction}
                  </button>
                </div>
              </form>

              {/* Feed Filter Pills */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ["all", "All Posts"],
                      ["following", "Following"],
                      ["shop", "Shop Drops"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFeedFilter(key)}
                      data-testid={`feed-filter-${key}`}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                        feedFilter === key
                          ? "bg-slate-900 text-white"
                          : "ft-card ft-ink-secondary hover:text-[#2563EB]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setView("people")}
                  className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer lg:hidden"
                >
                  All people →
                </button>
              </div>

              {/* Feed Posts */}
              {visiblePosts.length === 0 ? (
                <div className="ft-card rounded-2xl p-10 text-center space-y-2">
                  <p className="text-sm font-bold ft-ink">No posts in this tab yet</p>
                  <p className="text-xs ft-ink-muted">
                    Follow creators to see their latest posts in your Following feed.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {visiblePosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currency={currency}
                      onReact={handleReact}
                      onComment={handleComment}
                      onGiftAuthor={() => setView("gifts")}
                      onShare={(p) => {
                        const url = `${window.location.origin}/profile/${p.author.handle}`;
                        navigator.clipboard?.writeText(url).catch(() => {});
                        onToast(`Copied link to @${p.author.handle}`, "info");
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          ) : view === "people" ? (
            <PeopleDirectoryView
              members={members}
              onOpenFollowList={(u, tab) =>
                setFollowModal({ userId: u.id, displayName: u.displayName, tab })
              }
            />
          ) : view === "reels" ? (
            <ReelsView posts={posts} onReact={(id, tp) => void handleReact(id, tp)} />
          ) : view === "marketplace" ? (
            <MarketplaceView
              listings={listings}
              subscription={subscription}
              currency={currency}
              onToggleSubscription={handleToggleSubscription}
              onCreateListing={handleCreateListing}
            />
          ) : view === "groups" ? (
            <GroupsView groups={groups} onToggleGroup={handleToggleGroup} />
          ) : view === "messages" ? (
            <MessagesView
              viewerId={viewer?.id ?? null}
              members={members}
              messages={messages}
              initialPeerId={chatPeerId}
              onSendMessage={handleSendMessage}
            />
          ) : view === "gifts" ? (
            <GiftsView
              viewerId={viewer?.id ?? null}
              members={members}
              gifts={gifts}
              currency={currency}
              onSendGift={handleSendGift}
            />
          ) : view === "studio" ? (
            <StudioAndThemesView
              theme={theme}
              onChangeTheme={(nextTheme) => onSavePreference({ preferredTheme: nextTheme })}
            />
          ) : (
            <AdminAndMapView members={members} currency={currency} />
          )}
        </main>

        {/* Right Sticky Rail */}
        <aside className="hidden lg:block sticky top-20 space-y-4">
          {/* Who to Follow */}
          <section className="ft-card rounded-2xl p-4 space-y-3" data-testid="who-to-follow-card">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold ft-ink">{t.whoToFollow}</h2>
              <button
                type="button"
                onClick={() => setView("people")}
                className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                See all
              </button>
            </div>
            <div className="space-y-3">
              {suggestedMembers.map((member) => {
                const count = getFollowersCount(member.id, member.followersCount);
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-2"
                    data-testid={`sidebar-member-${member.id}`}
                  >
                    <Link
                      href={`/profile/${member.handle}`}
                      className="flex items-center gap-2.5 min-w-0 group"
                    >
                      <img
                        src={member.avatarUrl}
                        alt={member.displayName}
                        className="w-9 h-9 rounded-full object-cover border ft-border shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold ft-ink truncate group-hover:text-[#2563EB]">
                            {member.displayName}
                          </span>
                          <RoleBadge isVerified={member.isVerified} role={member.role} />
                        </div>
                        <div
                          className="text-[11px] ft-ink-muted tabular-nums truncate"
                          data-testid={`sidebar-count-${member.id}`}
                        >
                          {count} {count === 1 ? "follower" : "followers"}
                        </div>
                      </div>
                    </Link>
                    <FollowButton
                      targetId={member.id}
                      targetName={member.displayName}
                      size="xs"
                      source="who-to-follow"
                    />
                  </div>
                );
              })}
            </div>
          </section>

          {/* Verified Marketplace Promo */}
          <section className="ft-card rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <Store className="w-3 h-3" />
                <span>Marketplace</span>
              </span>
              <span className="text-xs font-extrabold ft-ink tabular-nums">
                {formatMoney(3200, currency)}
                <span className="font-normal ft-ink-muted">{t.perMonth}</span>
              </span>
            </div>
            <h3 className="text-xs font-bold ft-ink">{t.rentSpace}</h3>
            <p className="text-[11px] ft-ink-muted leading-relaxed">
              Verified members get a clean storefront right inside the feed. Default pricing in USD.
            </p>
            <button
              type="button"
              onClick={() => setView("marketplace")}
              className="w-full rounded-full border ft-border ft-surface-muted py-1.5 text-xs font-semibold ft-ink hover:border-blue-300 hover:text-[#2563EB] cursor-pointer transition"
            >
              {subscription?.status === "active" ? "Manage My Space" : "Open Shop"}
            </button>
          </section>

          {/* Support Bots */}
          <section className="ft-card rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold ft-ink flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-indigo-600" />
              <span>Voice &amp; Auto Support</span>
            </h3>
            <div className="space-y-2.5">
              {bots.map((bot) => (
                <div key={bot.id} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setChatPeerId(bot.id);
                      setView("messages");
                    }}
                    className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
                  >
                    <img
                      src={bot.avatarUrl}
                      alt={bot.displayName}
                      className="w-8 h-8 rounded-full object-cover border ft-border"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold ft-ink group-hover:text-[#2563EB] truncate">
                        {bot.displayName}
                      </div>
                      <div className="text-[10px] text-emerald-600 font-medium">Ask anything</div>
                    </div>
                  </button>
                  <FollowButton
                    targetId={bot.id}
                    targetName={bot.displayName}
                    size="xs"
                    source="bots-rail"
                  />
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t ft-border backdrop-blur-md grid grid-cols-5"
        style={{ backgroundColor: "var(--ft-header)" }}
      >
        {(
          [
            ["feed", "Feed", <Home key="h" className="w-4 h-4" />],
            ["people", "People", <UserCheck key="p" className="w-4 h-4" />],
            ["reels", "Reels", <Film key="r" className="w-4 h-4" />],
            ["marketplace", "Shop", <Store key="s" className="w-4 h-4" />],
            ["messages", "Chat", <MessageSquare key="m" className="w-4 h-4" />],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
              view === id ? "text-[#2563EB]" : "ft-ink-muted"
            }`}
          >
            {icon}
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <FlowyAssistant viewer={viewer} onNavigate={(v) => setView(v as NavView)} />

      {/* Story Lightbox Modal */}
      {activeStory ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          onClick={() => setActiveStory(null)}
        >
          <div
            className="relative w-full max-w-sm rounded-3xl overflow-hidden bg-slate-900 shadow-2xl aspect-[3/4]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeStory.mediaUrl}
              alt={activeStory.caption}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/55" />
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
              <Link
                href={`/profile/${activeStory.author.handle}`}
                onClick={() => setActiveStory(null)}
                className="flex items-center gap-2.5 text-white min-w-0"
              >
                <img
                  src={activeStory.author.avatarUrl}
                  alt={activeStory.author.displayName}
                  className="w-9 h-9 rounded-full object-cover border border-white"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{activeStory.author.displayName}</div>
                  <div className="text-[10px] text-white/80">
                    {formatRelativeTime(activeStory.createdAt)}
                  </div>
                </div>
              </Link>
              <div className="flex items-center gap-2">
                <FollowButton
                  targetId={activeStory.author.id}
                  targetName={activeStory.author.displayName}
                  size="xs"
                  source="story"
                />
                <button
                  type="button"
                  onClick={() => setActiveStory(null)}
                  aria-label="Close story"
                  className="rounded-full bg-black/50 p-1.5 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <p className="absolute bottom-5 left-5 right-5 text-sm font-medium text-white leading-snug">
              {activeStory.caption}
            </p>
          </div>
        </div>
      ) : null}

      {/* Followers / Following Modal */}
      {followModal ? (
        <FollowListModal
          key={`${followModal.userId}-${followModal.tab}`}
          userId={followModal.userId}
          displayName={followModal.displayName}
          initialTab={followModal.tab}
          onClose={() => setFollowModal(null)}
        />
      ) : null}
    </div>
  );
}
