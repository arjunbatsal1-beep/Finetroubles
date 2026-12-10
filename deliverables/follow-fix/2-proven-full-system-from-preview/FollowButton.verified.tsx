"use client";

import React, { useState } from "react";
import { Check, Loader2, UserMinus, UserPlus } from "lucide-react";
import { useFollow } from "./FollowProvider";
import { LABELS } from "@/lib/i18n";

export function FollowButton({
  targetId,
  targetName,
  size = "sm",
  source = "button",
  className = "",
}: {
  targetId: string;
  targetName?: string;
  size?: "xs" | "sm" | "md";
  source?: string;
  className?: string;
}) {
  const { viewerId, locale, isFollowing, isPending, toggleFollow } = useFollow();
  const [hovered, setHovered] = useState(false);

  // Never render a Follow button on the signed-in user's own profile/post
  if (viewerId && viewerId === targetId) {
    return null;
  }

  const following = isFollowing(targetId);
  const busy = isPending(targetId);
  const t = LABELS[locale] ?? LABELS.en;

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
    void toggleFollow(targetId, source);
  };

  const showUnfollowHover = following && hovered && !busy;

  return (
    <button
      type="button"
      onClick={handleClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      disabled={busy}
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
      data-testid={`follow-btn-${targetId}`}
      data-follow-state={busy ? "pending" : following ? "following" : "not_following"}
      className={`inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap shrink-0 transition-all duration-150 select-none cursor-pointer disabled:cursor-wait active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 ${sizeClasses} ${
        busy
          ? following
            ? "border border-slate-300 bg-slate-100 text-slate-500 opacity-85"
            : "bg-blue-500 text-white opacity-85"
          : showUnfollowHover
            ? "border border-rose-300 bg-rose-50 text-rose-600"
            : following
              ? "border border-slate-300 bg-white text-slate-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 shadow-[0_1px_1px_rgba(15,23,42,0.03)]"
              : "bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-[0_1px_2px_rgba(37,99,235,0.28)]"
      } ${className}`}
    >
      {busy ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{t.saving}</span>
        </>
      ) : showUnfollowHover ? (
        <>
          <UserMinus className="w-3.5 h-3.5 shrink-0" />
          <span>{t.unfollow}</span>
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
