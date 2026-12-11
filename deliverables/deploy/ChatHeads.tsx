"use client";

/**
 * Floating chat heads — Facebook-Messenger style.
 *
 * A head only pops for a conversation that has UNREAD messages, and the bubble
 * shows that member's real avatar (resolved from the server, never swapped).
 * Toggle: Settings → Chat display → "Floating chat heads".
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Send, X } from "lucide-react";
import { Avatar } from "@/components/ui";
import { api, timeAgo, cx } from "@/lib/api";

type MemberInfo = { id: number; fullName: string; avatarUrl: string; isOnline: boolean; isVerified: boolean };

type Conv = {
  id: number;
  participants: number[];
  participantNames?: string[];
  participantAvatars?: string[];
  participantsInfo?: MemberInfo[];
  lastMessage: string;
  lastMessageTime: string | null;
  unreadCount: Record<string, number> | null;
  isGroup: boolean;
  title?: string;
};

type Msg = {
  id: number;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  content: string;
  mediaUrls: string[] | null;
  mediaType: string;
  isRead: boolean;
  createdAt: string;
};

export default function ChatHeads() {
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setEnabled(localStorage.getItem("ft_chat_heads") !== "off");
    const onChange = () => setEnabled(localStorage.getItem("ft_chat_heads") !== "off");
    window.addEventListener("ft-chat-heads-change", onChange);
    return () => window.removeEventListener("ft-chat-heads-change", onChange);
  }, []);

  const convs = useQuery({
    queryKey: ["conversations"],
    queryFn: () => api<{ conversations: Conv[] }>("/api/chat?action=conversations"),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const active = useQuery({
    queryKey: ["chat-head-msgs", openId],
    enabled: openId !== null,
    queryFn: () => api<{ messages: Msg[] }>(`/api/chat?action=messages&id=${openId}`),
    refetchInterval: 7_000,
  });

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [active.data, openId]);

  const all = convs.data?.conversations || [];

  /** The other member in a 1-on-1 chat (resolved, correct avatar). */
  const otherOf = useCallback((c: Conv): MemberInfo | null => {
    if (c.isGroup) return null;
    const names = c.participantNames || [];
    const avatars = c.participantAvatars || [];
    const parts = c.participants || [];
    if (c.participantsInfo?.length) {
      // the participant whose name is not mine — resolved server-side
      const sorted = [...c.participantsInfo].sort((a, b) => parts.indexOf(a.id) - parts.indexOf(b.id));
      return sorted.find((p) => names[parts.indexOf(p.id)] !== undefined) || sorted[0] || null;
    }
    const idx = parts.length > 1 ? 1 : 0;
    return { id: parts[idx] ?? 0, fullName: names[idx] || "Member", avatarUrl: avatars[idx] || "", isOnline: false, isVerified: false };
  }, []);

  /**
   * Heads = 1-on-1 chats that have UNREAD messages from that member only.
   * (unreadCount is keyed by member id in the app's API.)
   */
  const heads = useMemo(() => {
    return all
      .filter((c) => !c.isGroup)
      .filter((c) => !dismissed.includes(c.id) && c.id !== openId)
      .map((c) => {
        const other = otherOf(c);
        if (!other || !other.id) return null;
        const unreadMap = (c.unreadCount as Record<string, number> | null) || {};
        const unread = Number(unreadMap[String(other.id)] || 0);
        return { conv: c, other, unread };
      })
      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => x !== null && x.unread > 0)
      .sort((a, b) => b.unread - a.unread)
      .slice(0, 4);
  }, [all, dismissed, openId, otherOf]);

  const conv = all.find((c) => c.id === openId);
  const openOther = conv ? otherOf(conv) : null;

  const send = async () => {
    if (!openId || !draft.trim() || sending) return;
    setSending(true);
    try {
      await api("/api/chat?action=send", {
        method: "POST",
        body: JSON.stringify({ conversation_id: openId, content: draft.trim(), media_urls: [], media_type: "text" }),
      });
      setDraft("");
      await qc.invalidateQueries({ queryKey: ["chat-head-msgs", openId] });
      await qc.invalidateQueries({ queryKey: ["conversations"] });
    } finally {
      setSending(false);
    }
  };

  if (!enabled) return null;

  return (
    <>
      {/* Only members with unread messages pop a head */}
      {!openId
        ? heads.map(({ conv: c, other, unread }, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenId(c.id)}
              aria-label={"Open chat with " + other.fullName + " — " + unread + " unread"}
              title={other.fullName + " sent you a message"}
              className="fixed z-[78] grid h-12 w-12 place-items-center overflow-hidden rounded-full border-2 border-white bg-white shadow-[0_10px_26px_-8px_rgba(15,23,42,0.55)] transition hover:scale-105 active:scale-95"
              style={{ right: "1.05rem", bottom: "calc(9.6rem + " + i * 3.4 + "rem)" }}
            >
              <Avatar name={other.fullName} src={other.avatarUrl || undefined} size={44} online={other.isOnline} verified={other.isVerified} />
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white tabular-nums">
                {unread > 9 ? "9+" : unread}
              </span>
              <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-sky-500 text-white ring-2 ring-white">
                <MessageCircle className="h-3 w-3" />
              </span>
            </button>
          ))
        : null}

      {openId && conv && openOther ? (
        <aside
          className="fixed z-[92] flex h-[min(60dvh,430px)] w-[min(88vw,320px)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          style={{ right: "1rem", bottom: "calc(7.4rem + env(safe-area-inset-bottom))" }}
        >
          <header className="flex shrink-0 items-center gap-2.5 border-b border-slate-100 bg-white/95 px-3 py-2.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
            <Avatar name={openOther.fullName} src={openOther.avatarUrl || undefined} size={34} online={openOther.isOnline} verified={openOther.isVerified} />
            <Link href={"/Messages?id=" + conv.id} className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-extrabold text-slate-900 dark:text-white">{openOther.fullName}</p>
              <p className="text-[10px] font-semibold text-emerald-600">{openOther.isOnline ? "Online now" : "Offline"}</p>
            </Link>
            <button
              type="button"
              onClick={() => { setDismissed((d) => [...d, conv.id]); setOpenId(null); }}
              aria-label="Close chat head"
              className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-90 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div ref={bodyRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-slate-50/70 px-3 py-3 dark:bg-slate-900/40">
            {(active.data?.messages || []).slice(-14).map((m) => (
              <div key={m.id} className={cx("flex", m.senderId === openOther.id ? "justify-start" : "justify-end")}>
                <div
                  className={cx(
                    "max-w-[86%] rounded-2xl px-3 py-2 text-[12.5px] leading-snug",
                    m.mediaType === "buzz"
                      ? "bg-amber-50 font-extrabold text-amber-700 dark:bg-amber-500/10"
                      : m.senderId === openOther.id
                        ? "border border-slate-100 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        : "bg-sky-500 text-white",
                  )}
                >
                  {m.mediaUrls?.length ? <audio src={m.mediaUrls[0]} controls className="mb-1 w-full" /> : null}
                  <p>{m.content}</p>
                  <p className={cx("mt-0.5 text-[9.5px]", m.senderId === openOther.id ? "text-slate-400" : "text-white/70")}>{timeAgo(m.createdAt)}</p>
                </div>
              </div>
            ))}
            {(active.data?.messages || []).length === 0 ? <p className="py-6 text-center text-[11.5px] text-slate-400">Say hello 👋</p> : null}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 border-t border-slate-100 p-2 dark:border-slate-800">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Type a message…"
              className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-3.5 text-[12.5px] outline-none focus:border-sky-300 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={send}
              disabled={!draft.trim() || sending}
              aria-label="Send"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sky-500 text-white transition hover:bg-sky-600 active:scale-90 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <Link href={"/Messages?id=" + conv.id} className="shrink-0 border-t border-slate-100 py-2 text-center text-[11px] font-extrabold text-sky-600 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800">
            Open full conversation
          </Link>
        </aside>
      ) : null}
    </>
  );
}
