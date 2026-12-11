"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, UserPlus } from "lucide-react";
import { useFollowOptional } from "./FollowProvider";

/**
 * DROP-IN REPLACEMENT for any existing Follow button.
 *
 * Works in two modes:
 *  1. Inside <FollowProvider>  -> shares one synced follow state across the whole app.
 *  2. Standalone (no provider) -> loads state from /api/follows and saves via /api/follows/toggle.
 *
 * Props accept the most common names used by existing Follow buttons:
 *   <FollowButton targetId="usr-123" />
 *   <FollowButton userId="usr-123" />
 *   <FollowButton targetUserId="usr-123" />
 *   <FollowButton profileId="usr-123" />
 *   <FollowButton id="usr-123" />
 */

const COOLDOWN_MS = 320;

const LABELS = {
  en: { follow: "Follow", following: "Following", unfollow: "Unfollow", saving: "Saving…" },
  es: { follow: "Seguir", following: "Siguiendo", unfollow: "Dejar de seguir", saving: "Guardando…" },
  fr: { follow: "Suivre", following: "Abonné", unfollow: "Ne plus suivre", saving: "En cours…" },
  hi: { follow: "फ़ॉलो करें", following: "फ़ॉलोइंग", unfollow: "अनफ़ॉलो", saving: "सेव हो रहा…" },
};

type LabelKey = keyof typeof LABELS;

/* Standalone (no provider) shared state: one request for the whole page. */
const standalone = {
  viewerId: null as string | null,
  following: new Set<string>(),
  loaded: false,
  loading: null as Promise<void> | null,
};

function ensureStandaloneLoaded(): Promise<void> {
  if (!standalone.loading) {
    standalone.loading = fetch("/api/follows", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        standalone.viewerId = d?.viewerId ?? null;
        standalone.following = new Set<string>(d?.followingIds ?? []);
        standalone.loaded = true;
      })
      .catch(() => {
        /* keep previous state on network error */
      });
  }
  return standalone.loading;
}

export function FollowButton({
  targetId,
  userId,
  targetUserId,
  profileId,
  id,
  targetName,
  size = "sm",
  source = "button",
  className = "",
  locale = "en",
}: {
  /** The member being followed. Aliases below are accepted for drop-in use. */
  targetId?: string;
  userId?: string;
  targetUserId?: string;
  profileId?: string;
  id?: string;
  targetName?: string;
  size?: "xs" | "sm" | "md";
  source?: string;
  className?: string;
  locale?: string;
}) {
  const ctx = useFollowOptional();
  const resolvedTargetId = targetId ?? targetUserId ?? userId ?? profileId ?? id;

  const [hydrated, setHydrated] = useState(ctx ? true : standalone.loaded);
  const [, setTick] = useState(0);
  const [standaloneBusy, setStandaloneBusy] = useState(false);
  const lockRef = useRef(false);
  const cooldownRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (ctx || !resolvedTargetId) return;
    let active = true;
    void ensureStandaloneLoaded().then(() => {
      if (active) {
        setHydrated(true);
        setTick((n) => n + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [ctx, resolvedTargetId]);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearTimeout(cooldownRef.current);
    };
  }, []);

  const standaloneToggle = useCallback(async () => {
    if (!resolvedTargetId || lockRef.current) return;
    lockRef.current = true;
    setStandaloneBusy(true);

    const wasFollowing = standalone.following.has(resolvedTargetId);

    try {
      const res = await fetch("/api/follows/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetId: resolvedTargetId,
          expectedAction: wasFollowing ? "unfollow" : "follow",
          source,
        }),
      });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.ok) {
        if (data.isFollowing) standalone.following.add(resolvedTargetId);
        else standalone.following.delete(resolvedTargetId);
        setTick((n) => n + 1);
      }
    } catch {
      /* network error: state unchanged */
    } finally {
      cooldownRef.current = setTimeout(() => {
        lockRef.current = false;
        setStandaloneBusy(false);
      }, COOLDOWN_MS);
    }
  }, [resolvedTargetId, source]);

  if (!resolvedTargetId) return null;

  const following = ctx ? ctx.isFollowing(resolvedTargetId) : standalone.following.has(resolvedTargetId);
  const busy = ctx ? ctx.isPending(resolvedTargetId) : standaloneBusy;
  const activeViewerId = ctx ? ctx.viewerId : standalone.viewerId;
  const lang = (LABELS[locale as LabelKey] ? locale : "en") as LabelKey;
  const t = LABELS[lang] ?? LABELS.en;

  // Never show a Follow button on your own profile
  if (activeViewerId && activeViewerId === resolvedTargetId) return null;

  const sizeClasses =
    size === "xs"
      ? "h-7 px-3 text-xs min-w-[82px] gap-1"
      : size === "md"
        ? "h-10 px-5 text-sm min-w-[122px] gap-1.5"
        : "h-8 px-3.5 text-xs min-w-[96px] gap-1.5";

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    if (ctx) void ctx.toggleFollow(resolvedTargetId, source);
    else void standaloneToggle();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy || !hydrated}
      aria-pressed={following}
      aria-busy={busy}
      aria-label={
        targetName
          ? following
            ? `Unfollow ${targetName}`
            : `Follow ${targetName}`
          : following
            ? "Unfollow"
            : "Follow"
      }
      data-testid={`follow-btn-${resolvedTargetId}`}
      data-follow-state={busy ? "pending" : following ? "following" : "not_following"}
      className={`inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap shrink-0 transition-all duration-150 select-none cursor-pointer disabled:cursor-wait active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 ${sizeClasses} ${
        busy
          ? following
            ? "border border-slate-300 bg-slate-100 text-slate-500 opacity-85"
            : "bg-blue-500 text-white opacity-85"
          : following
            ? "border border-slate-300 bg-white text-slate-800 shadow-[0_1px_1px_rgba(15,23,42,0.03)]"
            : "bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-[0_1px_2px_rgba(37,99,235,0.28)]"
      } ${className}`}
    >
      {busy ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{t.saving}</span>
        </>
      ) : following ? (
        <>
          <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span>{t.following}</span>
        </>
      ) : (
        <>
          <UserPlus className="w-3.5 h-3.5 shrink-0" />
          <span>{t.follow}</span>
        </>
      )}
    </button>
  );
}
