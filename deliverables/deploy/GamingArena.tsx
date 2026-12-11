"use client";

/**
 * Finetroubles Ultimate Gaming Arena — premium console-style dashboard.
 * Dark cinematic interface, featured carousel, game library, challenges,
 * gaming profiles, leaderboards. Fully responsive.
 */

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Gamepad2, Trophy, Users, Flame, Star, Crown, Zap, Play, Swords, Target,
  Flag, Timer, Gift, TrendingUp, Medal, ChevronRight, Shield, Coins, Car,
  Plane, Crosshair, Sparkles, Dice5, Bomb, Grid3x3, Brain, Swords as SwordIcon, Circle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, EmptyState, SkeletonList, notify, SectionLabel } from "@/components/ui";
import { api, fmtCoins } from "@/lib/api";
import { useMe } from "@/lib/hooks";

export type ArenaGame = {
  key: string;
  title: string;
  desc: string;
  href: string;
  category: "3D" | "Arcade" | "Sports" | "Racing" | "Strategy" | "Puzzle";
  mode: "Single" | "Multiplayer" | "Both";
  tier: "featured" | "new" | "trending" | "classic";
  tech: "Three.js 3D" | "Canvas 2D" | "HTML5";
  accent: string;
  gradient: string;
};

export const ARENA_GAMES: ArenaGame[] = [
  {
    key: "chess", title: "Chess Master 3D", desc: "Full legal-move chess vs a minimax engine. Checkmate to win. Ranked.",
    href: "/ArenaChess", category: "Strategy", mode: "Both", tier: "featured", tech: "Three.js 3D",
    accent: "#a78bfa", gradient: "linear-gradient(135deg,#1e1b4b 0%,#6d28d9 100%)",
  },
  {
    key: "fifasoccer", title: "Striker Champions", desc: "Top-down football with dribbling, passing and a CPU keeper. 90-second matches.",
    href: "/ArenaSoccer", category: "Sports", mode: "Both", tier: "featured", tech: "Canvas 2D",
    accent: "#22c55e", gradient: "linear-gradient(135deg,#052e16 0%,#16a34a 100%)",
  },
  {
    key: "carrace", title: "Nitro Highway 3D", desc: "Endless 3D highway racing. Dodge traffic, trigger nitro, chase the distance record.",
    href: "/ArenaRace", category: "Racing", mode: "Single", tier: "featured", tech: "Three.js 3D",
    accent: "#38bdf8", gradient: "linear-gradient(135deg,#0c1a3a 0%,#0ea5e9 100%)",
  },
  {
    key: "snooker", title: "Snooker Elite", desc: "Physics-based potting with spin, aim line and CPU opponent. Red 3, black 7.",
    href: "/ArenaSnooker", category: "Sports", mode: "Both", tier: "trending", tech: "Canvas 2D",
    accent: "#f472b6", gradient: "linear-gradient(135deg,#3b0764 0%,#0b3d2c 100%)",
  },
  {
    key: "ludo", title: "Ludo Royale", desc: "Classic 4-player Ludo vs three computer players. Roll, race, reach 57 first.",
    href: "/ArenaLudo", category: "Puzzle", mode: "Both", tier: "trending", tech: "Canvas 2D",
    accent: "#f59e0b", gradient: "linear-gradient(135deg,#451a03 0%,#ea580c 100%)",
  },
  {
    key: "flight", title: "Sky Pilot 3D", desc: "3D-perspective jet flight. Steer through gates, manage altitude, refuel in flight.",
    href: "/ArenaFlight", category: "3D", mode: "Single", tier: "new", tech: "Canvas 2D",
    accent: "#60a5fa", gradient: "linear-gradient(135deg,#0c1a3a 0%,#38bdf8 100%)",
  },
  {
    key: "sniper", title: "Sniper Ops", desc: "Scope-based precision shooting. Hit red targets, protect hostages, reload tactically.",
    href: "/ArenaSniper", category: "3D", mode: "Single", tier: "new", tech: "Canvas 2D",
    accent: "#f87171", gradient: "linear-gradient(135deg,#450a0a 0%,#dc2626 100%)",
  },
  {
    key: "gta", title: "Vice Streets", desc: "Open-city arcade chase. Drive fast, dodge police, survive the rising wanted level.",
    href: "/ArenaStreets", category: "3D", mode: "Single", tier: "trending", tech: "Canvas 2D",
    accent: "#fbbf24", gradient: "linear-gradient(135deg,#0f172a 0%,#b45309 100%)",
  },
  {
    key: "2048", title: "2048 Infinite", desc: "Slide, merge, chase the tile. Best score earns coins.",
    href: "/Game2048", category: "Puzzle", mode: "Single", tier: "classic", tech: "HTML5",
    accent: "#f97316", gradient: "linear-gradient(135deg,#431407 0%,#ea580c 100%)",
  },
  {
    key: "snake", title: "Snake Neon", desc: "Classic arcade run with neon glow. Collect apples and beat your best.",
    href: "/GameSnake", category: "Arcade", mode: "Single", tier: "classic", tech: "HTML5",
    accent: "#4ade80", gradient: "linear-gradient(135deg,#052e16 0%,#22c55e 100%)",
  },
  {
    key: "minesweeper", title: "Minesweeper Pro", desc: "Flag the mines and uncover every safe square. Three difficulties.",
    href: "/GameMinesweeper", category: "Puzzle", mode: "Single", tier: "classic", tech: "HTML5",
    accent: "#94a3b8", gradient: "linear-gradient(135deg,#0f172a 0%,#475569 100%)",
  },
  {
    key: "wordduel", title: "Word Duel Arena", desc: "Beat our AI opponent at the daily word challenge. Ranked.",
    href: "/WordDuelGame", category: "Strategy", mode: "Both", tier: "classic", tech: "HTML5",
    accent: "#c084fc", gradient: "linear-gradient(135deg,#2e1065 0%,#a855f7 100%)",
  },
];

const CATEGORIES = ["All", "3D", "Sports", "Racing", "Strategy", "Puzzle", "Arcade"] as const;

function CoverArt({ game, size = "md" }: { game: ArenaGame; size?: "md" | "lg" }) {
  const h = size === "lg" ? "h-44" : "h-32";
  return (
    <div className={"relative w-full overflow-hidden " + h} style={{ background: game.gradient }}>
      <div className="pointer-events-none absolute inset-0 opacity-25"
        style={{ background: "radial-gradient(circle at 30% 20%, rgba(255,255,255,.45) 0%, transparent 55%)" }} />
      <div className="pointer-events-none absolute inset-0 opacity-30"
        style={{ background: "repeating-linear-gradient(115deg, rgba(255,255,255,.06) 0 2px, transparent 2px 26px)" }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
        {game.category === "Sports" ? <Circle className="h-10 w-10 opacity-90" />
          : game.category === "Racing" ? <Car className="h-10 w-10 opacity-90" />
          : game.category === "3D" ? <Plane className="h-10 w-10 opacity-90" />
          : game.category === "Strategy" ? <Crown className="h-10 w-10 opacity-90" />
          : game.category === "Puzzle" ? <Grid3x3 className="h-10 w-10 opacity-90" />
          : <Gamepad2 className="h-10 w-10 opacity-90" />}
        <p className="px-3 text-center font-display text-[15px] font-black uppercase tracking-wide drop-shadow">{game.title}</p>
      </div>
      <span className="absolute right-2 top-2 rounded-full bg-black/45 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white backdrop-blur">
        {game.tech}
      </span>
    </div>
  );
}

function GameCard({ game, featured }: { game: ArenaGame; featured?: boolean }) {
  return (
    <Link
      href={game.href}
      className={
        "group block overflow-hidden rounded-2xl border border-white/10 bg-[#0d1526] transition-all duration-200 hover:-translate-y-1 hover:border-white/25 hover:shadow-[0_20px_46px_-18px_rgba(0,0,0,0.85)] " +
        (featured ? "min-w-[290px] shrink-0" : "")
      }
    >
      <div className="relative">
        <CoverArt game={game} size={featured ? "lg" : "md"} />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
        <span className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white"
          style={{ backgroundColor: game.accent }}>
          {game.category}
        </span>
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[9.5px] font-bold text-white backdrop-blur">
          {game.mode === "Both" ? <><Users className="h-3 w-3" /> Single + Multi</> : game.mode === "Multiplayer" ? <><Users className="h-3 w-3" /> Multiplayer</> : <><Play className="h-3 w-3" /> Single player</>}
        </span>
      </div>
      <div className="p-3">
        <p className="line-clamp-1 text-[13.5px] font-extrabold text-white">{game.title}</p>
        <p className="mt-1 line-clamp-2 min-h-[2.4em] text-[11.5px] leading-snug text-slate-400">{game.desc}</p>
        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold" style={{ color: game.accent }}>
          <Play className="h-3.5 w-3.5" /> Play now <ChevronRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}

function Row({ title, games, icon, note }: { title: string; games: ArenaGame[]; icon: React.ReactNode; note?: string }) {
  if (!games.length) return null;
  return (
    <section className="mb-7">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-[17px] font-black tracking-tight text-white">
          {icon} {title}
        </h2>
        {note ? <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">{note}</span> : null}
      </div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
        {games.map((g) => <GameCard key={g.key} game={g} featured />)}
      </div>
    </section>
  );
}

export function GamingArena() {
  const { data: meData } = useMe();
  const me = meData?.user;
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");

  const stats = useQuery({
    queryKey: ["games"],
    queryFn: () => api<{ stats: { totalGames: number; wins: number; losses: number; currentStreak: number; bestStreak: number } }>("/api/payments?action=games"),
    staleTime: 30_000,
  });
  const board = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => api<{ leaderboard: { totalXp: number; user: { fullName: string; avatarUrl: string; isVerified: boolean } }[] }>("/api/social?action=leaderboard"),
    staleTime: 60_000,
  });

  const featured = ARENA_GAMES.filter((g) => g.tier === "featured");
  const trending = ARENA_GAMES.filter((g) => g.tier === "trending");
  const newG = ARENA_GAMES.filter((g) => g.tier === "new");
  const classic = ARENA_GAMES.filter((g) => g.tier === "classic");
  const filtered = cat === "All" ? ARENA_GAMES : ARENA_GAMES.filter((g) => g.category === cat);
  const st = stats.data?.stats;

  return (
    <AppShell active="games">
      <div className="mx-auto w-full max-w-[1080px]">
        {/* Hero */}
        <div className="relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-[#070b14] p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#6d28d9]/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-[#0ea5e9]/20 blur-3xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white/85">
              <Gamepad2 className="h-3.5 w-3.5" /> Finetroubles Gaming Arena
            </span>
            <h1 className="mt-3 font-display text-[30px] font-black leading-tight tracking-tight text-white sm:text-[40px]">
              Play like a pro.<br />
              <span className="bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 bg-clip-text text-transparent">Win like a champion.</span>
            </h1>
            <p className="mt-2.5 max-w-xl text-[13px] leading-relaxed text-slate-300">
              A premium console-style gaming arena built into Finetroubles. Play instantly in your browser —
              no download, no install. Every score feeds your XP, coins and global ranking.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {featured.slice(0, 2).map((g) => (
                <Link key={g.key} href={g.href}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[13.5px] font-extrabold text-slate-900 transition hover:bg-slate-200 active:scale-95">
                  <Play className="h-4 w-4" /> Play {g.title}
                </Link>
              ))}
              <Link href="/GameCenter"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/25 px-6 text-[13.5px] font-extrabold text-white transition hover:bg-white/10">
                <Grid3x3 className="h-4 w-4" /> Classic games
              </Link>
            </div>
          </div>
        </div>

        {/* Player stats strip */}
        {me ? (
          <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "Games played", value: st?.totalGames ?? 0, icon: <Gamepad2 className="h-4 w-4" /> },
              { label: "Victories", value: st?.wins ?? 0, icon: <Medal className="h-4 w-4" /> },
              { label: "Win streak", value: st?.currentStreak ?? 0, icon: <Flame className="h-4 w-4" /> },
              { label: "Best streak", value: st?.bestStreak ?? 0, icon: <Trophy className="h-4 w-4" /> },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-center">
                <p className="flex items-center justify-center gap-1.5 text-[9.5px] font-extrabold uppercase tracking-wide text-slate-400">
                  {s.icon} {s.label}
                </p>
                <p className="mt-1 font-display text-[20px] font-black tabular-nums text-white">{s.value}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
            <p className="text-[12.5px] font-semibold text-slate-300">Sign in to save scores, earn coins and appear on leaderboards.</p>
            <Link href="/login"><Button size="sm" variant="green">Sign in</Button></Link>
          </div>
        )}

        {/* Featured carousel */}
        <Row title="Featured games" games={featured} icon={<Star className="h-4.5 w-4.5 text-amber-400" />} note="Hand-picked" />
        <Row title="Trending now" games={trending} icon={<Flame className="h-4.5 w-4.5 text-orange-400" />} />
        <Row title="New arrivals" games={newG} icon={<Zap className="h-4.5 w-4.5 text-sky-400" />} />

        {/* Full library */}
        <section className="mb-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-black tracking-tight text-white">
              <Gamepad2 className="h-4.5 w-4.5 text-violet-400" /> Game library
            </h2>
            <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">{filtered.length} games</span>
          </div>
          <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c}
                className={
                  "shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[11.5px] font-extrabold transition active:scale-95 " +
                  (cat === c ? "bg-white text-slate-900" : "border border-white/15 bg-white/[0.06] text-slate-300 hover:bg-white/15")
                }>
                {c}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((g) => <GameCard key={g.key} game={g} />)}
          </div>
        </section>

        {/* Leaderboard */}
        <section className="mb-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-black tracking-tight text-white">
              <Trophy className="h-4.5 w-4.5 text-amber-400" /> Global leaderboard
            </h2>
            <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">By XP</span>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
            {board.isLoading ? (
              <div className="p-5"><SkeletonList rows={4} /></div>
            ) : (board.data?.leaderboard || []).length === 0 ? (
              <div className="p-5"><EmptyState title="No rankings yet" hint="Play a game to appear on the leaderboard." /></div>
            ) : (
              (board.data?.leaderboard || []).slice(0, 10).map((row, i) => (
                <div key={i} className={"flex items-center gap-3 border-b border-white/5 px-4 py-2.5 last:border-0 " + (i === 0 ? "bg-amber-500/10" : "")}>
                  <span className={"grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-black " +
                    (i === 0 ? "bg-amber-400 text-slate-900" : i === 1 ? "bg-slate-300 text-slate-900" : i === 2 ? "bg-amber-700 text-white" : "bg-white/10 text-slate-300")}>
                    {i + 1}
                  </span>
                  <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-white/10">
                    {row.user?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.user.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-white">{row.user?.fullName || "Member"}</span>
                  <span className="shrink-0 text-[12px] font-extrabold text-amber-300 tabular-nums">{fmtCoins(row.totalXp)} XP</span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Modes explainer */}
        <section className="mb-4 grid gap-3 sm:grid-cols-3">
          {[
            { icon: <Play className="h-4 w-4" />, t: "Single player", d: "Play instantly against the computer. Every score saves to your profile." },
            { icon: <Users className="h-4 w-4" />, t: "Async challenges", d: "Post your score and any member can try to beat it with a challenge link." },
            { icon: <Trophy className="h-4 w-4" />, t: "Ranked & rewarded", d: "XP, coins, streaks and global leaderboards — earned through verified gameplay." },
          ].map((x) => (
            <div key={x.t} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <p className="flex items-center gap-2 text-[12.5px] font-extrabold text-white">{x.icon} {x.t}</p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">{x.d}</p>
            </div>
          ))}
        </section>

        <p className="pb-2 text-center text-[10.5px] font-semibold text-slate-500">
          Finetroubles Gaming Arena · built into your social platform · no download required
        </p>
      </div>
    </AppShell>
  );
}

export default GamingArena;
