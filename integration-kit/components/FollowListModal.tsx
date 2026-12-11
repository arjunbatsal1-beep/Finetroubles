"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, X } from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import { FollowButton } from "./FollowButton";
import { RoleBadge } from "./RoleBadge";

type FollowUserRow = SafeUser & { followedAt: string };

export function FollowListModal({
  userId,
  displayName,
  initialTab = "followers",
  onClose,
}: {
  userId: string;
  displayName: string;
  initialTab?: "followers" | "following";
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"followers" | "following">(initialTab);
  const [loading, setLoading] = useState(true);
  const [followers, setFollowers] = useState<FollowUserRow[]>([]);
  const [following, setFollowing] = useState<FollowUserRow[]>([]);

  useEffect(() => {
    let active = true;
    async function loadLists() {
      try {
        const res = await fetch(`/api/follows/${encodeURIComponent(userId)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!active || !data.ok) return;
        setFollowers(data.followers ?? []);
        setFollowing(data.following ?? []);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadLists();
    return () => {
      active = false;
    };
  }, [userId]);

  const rows = tab === "followers" ? followers : following;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="ft-card w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b ft-border">
          <h3 className="font-bold text-sm ft-ink">{displayName}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 ft-ink-muted hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b ft-border">
          <button
            type="button"
            onClick={() => setTab("followers")}
            className={`py-2.5 text-xs font-bold transition cursor-pointer border-b-2 ${
              tab === "followers"
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent ft-ink-muted hover:text-slate-700"
            }`}
          >
            Followers ({followers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("following")}
            className={`py-2.5 text-xs font-bold transition cursor-pointer border-b-2 ${
              tab === "following"
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent ft-ink-muted hover:text-slate-700"
            }`}
          >
            Following ({following.length})
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y ft-border">
          {loading ? (
            <div className="py-12 flex items-center justify-center ft-ink-muted text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading list…</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs ft-ink-muted">
              {tab === "followers"
                ? "No followers yet."
                : "Not following anyone yet."}
            </div>
          ) : (
            rows.map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <Link
                  href={`/profile/${member.handle}`}
                  onClick={onClose}
                  className="flex items-center gap-3 min-w-0 flex-1 group"
                >
                  <img
                    src={member.avatarUrl}
                    alt={member.displayName}
                    className="w-10 h-10 rounded-full object-cover shrink-0 border ft-border"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold ft-ink truncate group-hover:text-[#2563EB]">
                        {member.displayName}
                      </span>
                      <RoleBadge isVerified={member.isVerified} role={member.role} />
                    </div>
                    <div className="text-xs ft-ink-muted truncate">@{member.handle}</div>
                  </div>
                </Link>
                <FollowButton
                  targetId={member.id}
                  targetName={member.displayName}
                  size="xs"
                  source="follow-modal"
                />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
