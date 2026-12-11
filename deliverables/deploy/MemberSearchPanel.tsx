"use client";

/**
 * Member search + "People you may know" for the Messages sidebar.
 *
 * - Search any member by name (or @username) and start a chat instantly.
 * - Suggestions come from members you're NOT already chatting with.
 * - Respects the target member's "Who can message me" privacy (server-enforced).
 */

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search, UserPlus, X, Loader2, MessageCircle } from "lucide-react";
import { Avatar, Button, notify } from "@/components/ui";
import { api, cx } from "@/lib/api";

type Member = {
  id: number;
  fullName: string;
  username: string;
  avatarUrl: string;
  isVerified: boolean;
  isOnline: boolean;
  location?: string;
};

export default function MemberSearchPanel({ onStarted }: { onStarted?: (conversationId: number) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [starting, setStarting] = useState<number | null>(null);

  const members = useQuery({
    queryKey: ["members-directory"],
    queryFn: () => api<{ members: Member[] }>("/api/auth?action=members"),
    staleTime: 60_000,
  });

  const conversations = useQuery({
    queryKey: ["conversations"],
    queryFn: () => api<{ conversations: { participants: number[]; isGroup: boolean }[] }>("/api/chat?action=conversations"),
    staleTime: 15_000,
  });

  const existingIds = useMemo(() => {
    const set = new Set<number>();
    for (const c of conversations.data?.conversations || []) {
      if (!c.isGroup) for (const p of c.participants || []) set.add(p);
    }
    return set;
  }, [conversations.data]);

  const all = members.data?.members || [];

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return all
      .filter((m) => m.fullName?.toLowerCase().includes(term) || m.username?.toLowerCase().includes(term))
      .slice(0, 8);
  }, [all, q]);

  /** People you may know: verified/online members you haven't chatted with. */
  const suggestions = useMemo(() => {
    if (q.trim()) return [];
    return all
      .filter((m) => !existingIds.has(m.id))
      .sort((a, b) => Number(b.isVerified) - Number(a.isVerified) || Number(b.isOnline) - Number(a.isOnline))
      .slice(0, 6);
  }, [all, existingIds, q]);

  const startChat = async (member: Member) => {
    if (starting) return;
    setStarting(member.id);
    try {
      const d = await api<{ conversation: { id: number } }>("/api/chat?action=start", {
        method: "POST",
        body: JSON.stringify({ user_id: member.id }),
      });
      const id = d?.conversation?.id;
      notify.success("Chat opened with " + member.fullName);
      onStarted?.(id);
      router.push("/Messages?id=" + id);
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setStarting(null);
    }
  };

  const loading = members.isLoading || conversations.isLoading;

  return (
    <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
      {/* Search bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search members by name or @username"
          aria-label="Search members"
          className="h-10 w-full rounded-full border border-slate-200 bg-white pl-8 pr-8 text-[12.5px] font-semibold outline-none transition focus:border-sky-300 focus:ring-2 focus:ring-sky-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-sky-500/20"
        />
        {q ? (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-500 active:scale-90 dark:bg-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {/* Results / suggestions */}
      <div className="mt-2.5 max-h-72 space-y-1.5 overflow-y-auto pr-0.5" style={{ WebkitOverflowScrolling: "touch" }}>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-5 text-[11.5px] font-semibold text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading members…
          </div>
        ) : q.trim() && results.length === 0 ? (
          <p className="py-5 text-center text-[11.5px] font-semibold text-slate-400">No member matches “{q}”.</p>
        ) : null}

        {q.trim() ? (
          results.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => void startChat(m)}
              disabled={starting === m.id}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left transition hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 dark:hover:bg-slate-800"
            >
              <Avatar name={m.fullName} src={m.avatarUrl || undefined} size={36} online={m.isOnline} verified={m.isVerified} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-bold text-slate-900 dark:text-white">{m.fullName}</span>
                <span className="block truncate text-[10.5px] text-slate-400">@{m.username}{m.isOnline ? " · online" : ""}</span>
              </span>
              {starting === m.id ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-500" />
              ) : (
                <MessageCircle className="h-4 w-4 shrink-0 text-sky-500" />
              )}
            </button>
          ))
        ) : suggestions.length ? (
          <>
            <p className="px-1 pt-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">People you may know</p>
            {suggestions.map((m) => (
              <div key={m.id} className="flex items-center gap-2.5 rounded-2xl px-2.5 py-2 transition hover:bg-slate-50 dark:hover:bg-slate-800">
                <Avatar name={m.fullName} src={m.avatarUrl || undefined} size={36} online={m.isOnline} verified={m.isVerified} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-bold text-slate-900 dark:text-white">{m.fullName}</p>
                  <p className="truncate text-[10.5px] text-slate-400">@{m.username}{m.isOnline ? " · online" : ""}</p>
                </div>
                <Button size="sm" variant="soft" onClick={() => void startChat(m)} loading={starting === m.id}>
                  <UserPlus className="h-3.5 w-3.5" /> Chat
                </Button>
              </div>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
}
