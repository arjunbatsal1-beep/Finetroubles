"use client";

/** Striker Challenge — FIFA-style top-down soccer, you vs the computer keeper. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const W = 800, H = 500;

type Player = { x: number; y: number; vx: number; vy: number };
type Ball = { x: number; y: number; vx: number; vy: number };

export default function GameFifaSoccer() {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const me = useRef<Player>({ x: W / 2, y: H * 0.78, vx: 0, vy: 0 });
  const cpuP = useRef<Player>({ x: W / 2, y: H * 0.16, vx: 0, vy: 0 });
  const ball = useRef<Ball>({ x: W / 2, y: H / 2, vx: 0, vy: 0 });
  const keys = useRef<Record<string, boolean>>({});
  const [score, setScore] = useState(0);
  const [conceded, setConceded] = useState(0);
  const [clock, setClock] = useState(90);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);

  const restart = useCallback(() => {
    me.current = { x: W / 2, y: H * 0.78, vx: 0, vy: 0 };
    cpuP.current = { x: W / 2, y: H * 0.16, vx: 0, vy: 0 };
    ball.current = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    setScore(0); setConceded(0); setClock(90); setOver(false); setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing || over) return;
    const t = setInterval(() => setClock((c) => { if (c <= 1) { setOver(true); setPlaying(false); return 0; } return c - 1; }), 1000);
    return () => clearInterval(t);
  }, [playing, over]);

  useEffect(() => {
    if (over) void submitScore("fifasoccer" as GameKey, score, score > conceded);
  }, [over]);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => { keys.current[e.key] = true; };
    const ku = (e: KeyboardEvent) => { keys.current[e.key] = false; };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  useEffect(() => {
    if (!playing || over) return;
    let raf = 0;
    const step = () => {
      const m = me.current, c = cpuP.current, b = ball.current;
      const sp = 6.2;
      if (keys.current["ArrowLeft"] || keys.current["a"]) m.x -= sp;
      if (keys.current["ArrowRight"] || keys.current["d"]) m.x += sp;
      if (keys.current["ArrowUp"] || keys.current["w"]) m.y -= sp;
      if (keys.current["ArrowDown"] || keys.current["s"]) m.y += sp;
      m.x = Math.max(24, Math.min(W - 24, m.x));
      m.y = Math.max(24, Math.min(H - 24, m.y));

      /* cpu keeper tracks the ball */
      const speed = 3.4;
      if (b.x > c.x + 8) c.x += speed;
      if (b.x < c.x - 8) c.x -= speed;
      c.x = Math.max(24, Math.min(W - 24, c.x));
      c.y = Math.max(24, H * 0.24);

      /* ball physics */
      b.x += b.vx; b.y += b.vy;
      b.vx *= 0.97; b.vy *= 0.97;
      if (b.x < 14 || b.x > W - 14) { b.vx *= -0.85; b.x = Math.max(14, Math.min(W - 14, b.x)); }
      if (b.y < 14 || b.y > H - 14) { b.vy *= -0.85; b.y = Math.max(14, Math.min(H - 14, b.y)); }

      const dm = Math.hypot(b.x - m.x, b.y - m.y);
      if (dm < 30) {
        b.vx = (b.x - m.x) * 0.55 + (keys.current["ArrowUp"] || keys.current["w"] ? -7 : 0);
        b.vy = (b.y - m.y) * 0.55;
      }
      const dc = Math.hypot(b.x - c.x, b.y - c.y);
      if (dc < 30) { b.vx = (b.x - c.x) * 0.5; b.vy = Math.abs((b.y - c.y) * 0.5); }

      /* goals */
      if (b.y < 26 && b.x > W / 2 - 70 && b.x < W / 2 + 70) {
        setScore((v) => v + 1); b.x = W / 2; b.y = H / 2; b.vx = 0; b.vy = 0;
        notifyGoal("GOAL! 🔥");
      }
      if (b.y > H - 26 && b.x > W / 2 - 70 && b.x < W / 2 + 70) {
        setConceded((v) => v + 1); b.x = W / 2; b.y = H / 2; b.vx = 0; b.vy = 0;
      }

      const ctx = cv.current?.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#1a7a3c"; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
        for (let y = 0; y < H; y += 50) { ctx.fillStyle = y % 100 === 0 ? "#1a7a3c" : "#18813f"; ctx.fillRect(0, y, W, 50); }
        ctx.fillStyle = "#fff";
        ctx.fillRect(W / 2 - 70, 10, 140, 18);
        ctx.fillRect(W / 2 - 70, H - 28, 140, 18);
        ctx.strokeStyle = "#fff";
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 60, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(b.x, b.y, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2563eb";
        ctx.beginPath(); ctx.arc(m.x, m.y, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(c.x, c.y, 15, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, over]);

  const tap = (dir: string) => { keys.current[dir] = true; setTimeout(() => { keys.current[dir] = false; }, 120); };

  return (
    <GameFrame
      title="Striker Challenge"
      subtitle="Dribble past the computer keeper and score before the 90-second clock runs out. Arrow keys / WASD, or the touch pad below."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Your goals" value={score} accent="#22c55e" /><Hud label="Conceded" value={conceded} accent="#f87171" /><Hud label="Match clock" value={clock + "s"} accent="#fbbf24" /></>}
    >
      <canvas ref={cv} width={W} height={H} className="w-full" />
      <div className="bg-slate-900 p-3">
        <TouchControls onLeft={() => tap("ArrowLeft")} onRight={() => tap("ArrowRight")} onUp={() => tap("ArrowUp")} onDown={() => tap("ArrowDown")} onAction={() => tap("ArrowUp")} actionLabel="Shoot" />
      </div>
      {over ? <ChallengeBanner game={"fifasoccer" as GameKey} lastScore={score} /> : null}
    </GameFrame>
  );
}

function notifyGoal(msg: string) {
  /* small visual pulse handled by score state; hook kept for sound later */
}
