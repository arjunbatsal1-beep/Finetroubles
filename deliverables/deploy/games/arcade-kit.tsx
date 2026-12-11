"use client";

/**
 * Finetroubles Arcade — shared building blocks for the hi-tech games.
 * Canvas-based, mobile touch controls, coin rewards, online challenges.
 */

import React from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, Play, Pause, RotateCcw, Users, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button, notify, SectionLabel } from "@/components/ui";
import { api } from "@/lib/api";

export type GameKey = "snooker" | "fifasoccer" | "carrace" | "ludo" | "chess" | "flight";

export async function submitScore(game: GameKey, score: number, won: boolean) {
  try {
    const r = await api<{ coins: number }>("/api/payments?action=game_result", {
      method: "POST",
      body: JSON.stringify({ game, score, won, coins: Math.max(10, Math.round(score / 20)) }),
    });
    notify.success("Score saved — +" + r.coins + " coins!");
    return r.coins;
  } catch {
    notify.info("Score could not be saved right now.");
    return 0;
  }
}

export function GameFrame(props: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  hud?: React.ReactNode;
  onRestart: () => void;
  playing: boolean;
  onTogglePlay: () => void;
}) {
  return (
    <AppShell active="games">
      <div className="mx-auto w-full max-w-[900px] pb-6">
        <Link href="/GameCenter" className="mb-3 inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--ft-muted)] hover:text-[var(--ft-brand)]">
          <ArrowLeft className="h-4 w-4" /> Back to Game Centre
        </Link>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <SectionLabel>Finetroubles Arcade</SectionLabel>
            <h1 className="font-display text-[24px] font-black tracking-tight text-[var(--ft-ink)]">{props.title}</h1>
            <p className="mt-0.5 text-[12px] text-[var(--ft-muted)]">{props.subtitle}</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={props.onTogglePlay}>
              {props.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {props.playing ? "Pause" : "Play"}
            </Button>
            <Button size="sm" variant="soft" onClick={props.onRestart}>
              <RotateCcw className="h-4 w-4" /> Restart
            </Button>
          </div>
        </div>
        {props.hud ? <div className="mb-3 flex flex-wrap gap-2">{props.hud}</div> : null}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-950 shadow-[0_22px_50px_-26px_rgba(15,23,42,0.7)] dark:border-slate-700">
          {props.children}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ft-muted)]">
          <Trophy className="h-3.5 w-3.5" /> Your score is saved and can be challenged by other members online.
        </p>
      </div>
    </AppShell>
  );
}

export function Hud(props: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 dark:border-slate-700 dark:bg-slate-800">
      <p className="text-[9.5px] font-extrabold uppercase tracking-wide text-slate-400">{props.label}</p>
      <p className="font-display text-[17px] font-black tabular-nums" style={{ color: props.accent || "var(--ft-ink)" }}>
        {props.value}
      </p>
    </div>
  );
}

const btn = "grid h-14 w-14 select-none place-items-center rounded-2xl border border-white/15 bg-white/10 text-white active:scale-90 transition";

export function TouchControls(props: {
  onLeft?: () => void;
  onRight?: () => void;
  onUp?: () => void;
  onDown?: () => void;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3 sm:hidden">
      <div className="grid grid-cols-3 gap-1.5">
        <span />
        {props.onUp ? <button type="button" className={btn} onClick={props.onUp} aria-label="Up">▲</button> : <span />}
        <span />
        {props.onLeft ? <button type="button" className={btn} onClick={props.onLeft} aria-label="Left">◀</button> : <span />}
        <span />
        {props.onRight ? <button type="button" className={btn} onClick={props.onRight} aria-label="Right">▶</button> : <span />}
        {props.onDown ? <button type="button" className={btn} onClick={props.onDown} aria-label="Down">▼</button> : <span />}
      </div>
      {props.onAction ? (
        <button type="button" onClick={props.onAction} className="h-16 rounded-full bg-[var(--ft-brand)] px-6 text-[14px] font-extrabold text-white active:scale-95">
          {props.actionLabel || "Action"}
        </button>
      ) : null}
    </div>
  );
}

export function ChallengeBanner(props: { game: GameKey; lastScore: number }) {
  const link = typeof window !== "undefined"
    ? window.location.origin + "/GameCenter?beat=" + props.game + "&score=" + props.lastScore
    : "";
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-800">
      <p className="flex items-center gap-2 text-[12px] font-semibold text-slate-600 dark:text-slate-300">
        <Users className="h-4 w-4 text-[var(--ft-brand)]" />
        Challenge a member — they must beat your score of <strong className="tabular-nums">{props.lastScore}</strong>.
      </p>
      <Button
        size="sm"
        variant="green"
        onClick={() => {
          navigator.clipboard?.writeText(link).catch(() => {});
          notify.success("Challenge link copied — send it to any member!");
        }}
      >
        <Zap className="h-3.5 w-3.5" /> Copy challenge link
      </Button>
    </div>
  );
}
