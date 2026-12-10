"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Flame,
  Gift,
  Heart,
  MessageCircle,
  Play,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react";
import type { PostDTO } from "@/lib/bootstrap";
import { formatMoney, formatRelativeTime, type CurrencyCode } from "@/lib/i18n";
import { FollowButton } from "./FollowButton";
import { RoleBadge } from "./RoleBadge";

export function PostCard({
  post,
  currency,
  onReact,
  onComment,
  onGiftAuthor,
  onShare,
}: {
  post: PostDTO;
  currency: CurrencyCode;
  onReact: (postId: string, type: "like" | "love" | "fire") => Promise<void>;
  onComment: (postId: string, content: string) => Promise<void>;
  onGiftAuthor: (authorId: string) => void;
  onShare: (post: PostDTO) => void;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || sendingComment) return;
    setSendingComment(true);
    try {
      await onComment(post.id, commentText.trim());
      setCommentText("");
      setCommentsOpen(true);
    } finally {
      setSendingComment(false);
    }
  };

  return (
    <article
      className="ft-card rounded-2xl p-4 sm:p-5 space-y-3.5 transition"
      data-testid={`post-card-${post.id}`}
    >
      <header className="flex items-start justify-between gap-3">
        <Link
          href={`/profile/${post.author.handle}`}
          className="flex items-center gap-3 min-w-0 group"
        >
          <img
            src={post.author.avatarUrl}
            alt={post.author.displayName}
            className="w-10 h-10 rounded-full object-cover border ft-border shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold ft-ink truncate group-hover:text-[#2563EB] transition">
                {post.author.displayName}
              </span>
              <RoleBadge isVerified={post.author.isVerified} role={post.author.role} />
            </div>
            <div className="text-xs ft-ink-muted flex items-center gap-1.5 truncate">
              <span>@{post.author.handle}</span>
              <span>·</span>
              <span>{formatRelativeTime(post.createdAt)}</span>
              {post.groupName ? (
                <>
                  <span className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline font-medium text-[#2563EB]">
                    {post.groupName}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </Link>

        <FollowButton
          targetId={post.author.id}
          targetName={post.author.displayName}
          size="sm"
          source="feed-post"
        />
      </header>

      <p className="text-sm sm:text-[15px] leading-relaxed ft-ink whitespace-pre-line">
        {post.content}
      </p>

      {post.mediaUrl ? (
        <div className="relative overflow-hidden rounded-xl border ft-border bg-slate-100 aspect-[16/10]">
          <img
            src={post.mediaUrl}
            alt={`Post by ${post.author.displayName}`}
            className="w-full h-full object-cover"
          />
          {post.mediaType === "reel" ? (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-slate-900/80 backdrop-blur-xs px-2.5 py-1 text-[11px] font-semibold text-white">
              <Play className="w-3 h-3 fill-white" />
              <span>Reel</span>
            </span>
          ) : null}
          {post.listingPriceCents ? (
            <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-slate-900 shadow-sm tabular-nums border border-slate-200/80">
              {formatMoney(post.listingPriceCents, currency)}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t ft-border">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void onReact(post.id, "like")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              post.viewerReaction === "like"
                ? "bg-blue-50 text-[#2563EB]"
                : "ft-ink-secondary hover:bg-slate-100"
            }`}
          >
            <ThumbsUp
              className={`w-3.5 h-3.5 ${post.viewerReaction === "like" ? "fill-[#2563EB]" : ""}`}
            />
            <span className="tabular-nums">{post.reactionsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => void onReact(post.id, "love")}
            aria-label="Love post"
            className={`inline-flex items-center justify-center rounded-full p-1.5 transition cursor-pointer ${
              post.viewerReaction === "love"
                ? "bg-rose-50 text-rose-500"
                : "ft-ink-muted hover:bg-rose-50 hover:text-rose-500"
            }`}
          >
            <Heart
              className={`w-3.5 h-3.5 ${post.viewerReaction === "love" ? "fill-rose-500" : ""}`}
            />
          </button>

          <button
            type="button"
            onClick={() => void onReact(post.id, "fire")}
            aria-label="Fire reaction"
            className={`inline-flex items-center justify-center rounded-full p-1.5 transition cursor-pointer ${
              post.viewerReaction === "fire"
                ? "bg-amber-50 text-amber-500"
                : "ft-ink-muted hover:bg-amber-50 hover:text-amber-500"
            }`}
          >
            <Flame
              className={`w-3.5 h-3.5 ${post.viewerReaction === "fire" ? "fill-amber-500" : ""}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ft-ink-secondary hover:bg-slate-100 transition cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span className="tabular-nums">{post.commentsCount}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onGiftAuthor(post.author.id)}
            title="Send tip or gift card"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold ft-ink-secondary hover:bg-amber-50 hover:text-amber-700 transition cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Gift</span>
          </button>
          <button
            type="button"
            onClick={() => onShare(post)}
            aria-label="Copy profile link"
            className="inline-flex items-center justify-center rounded-full p-1.5 ft-ink-secondary hover:bg-slate-100 transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {commentsOpen ? (
        <div className="pt-2 border-t ft-border space-y-2.5">
          {post.comments.length > 0 ? (
            <div className="space-y-2">
              {post.comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <img
                    src={c.author.avatarUrl}
                    alt={c.author.displayName}
                    className="w-7 h-7 rounded-full object-cover border ft-border shrink-0 mt-0.5"
                  />
                  <div className="rounded-xl ft-surface-muted border ft-border px-3 py-2 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/profile/${c.author.handle}`}
                        className="text-xs font-bold ft-ink hover:text-[#2563EB]"
                      >
                        {c.author.displayName}
                      </Link>
                      <span className="text-[10px] ft-ink-muted">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs ft-ink-secondary mt-0.5">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <form onSubmit={(e) => void submitComment(e)} className="flex items-center gap-2">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a reply…"
              className="flex-1 rounded-full border ft-border px-3.5 py-1.5 text-xs ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <button
              type="submit"
              disabled={sendingComment || !commentText.trim()}
              aria-label="Send comment"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : null}
    </article>
  );
}
