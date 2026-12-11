"use client";

/** Snooker — physics-based potting with computer opponent. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const W = 800, H = 460;
const R_BALL = 9, R_CUE = 11;
const POCKET_R = 20;
const POCKETS = [
  { x: 30, y: 30 }, { x: W / 2, y: 24 }, { x: W - 30, y: 30 },
  { x: 30, y: H - 30 }, { x: W / 2, y: H - 24 }, { x: W - 30, y: H - 30 },
];

type Ball = { x: number; y: number; vx: number; vy: number; colour: string; points: number; potted: boolean };

function rack(): Ball[] {
  const balls: Ball[] = [
    { x: W * 0.25, y: H / 2, vx: 0, vy: 0, colour: "#f8fafc", points: 0, potted: false }, // cue
    { x: W * 0.72, y: H / 2, vx: 0, vy: 0, colour: "#dc2626", points: 3, potted: false },
    { x: W * 0.75, y: H / 2 - 12, vx: 0, vy: 0, colour: "#facc15", points: 2, potted: false },
    { x: W * 0.75, y: H / 2 + 12, vx: 0, vy: 0, colour: "#16a34a", points: 3, potted: false },
    { x: W * 0.78, y: H / 2 - 6, vx: 0, vy: 0, colour: "#7c3aed", points: 5, potted: false },
    { x: W * 0.78, y: H / 2 + 6, vx: 0, vy: 0, colour: "#f97316", points: 4, potted: false },
    { x: W * 0.81, y: H / 2, vx: 0, vy: 0, colour: "#0ea5e9", points: 5, potted: false },
    { x: W * 0.84, y: H / 2 - 10, vx: 0, vy: 0, colour: "#111827", points: 7, potted: false },
    { x: W * 0.84, y: H / 2 + 10, vx: 0, vy: 0, colour: "#ec4899", points: 6, potted: false },
  ];
  return balls;
}

export default function GameSnooker() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<Ball[]>(rack());
  const cueAngleRef = useRef(0);
  const powerRef = useRef(0);
  const [angle, setAngle] = useState(0);
  const [power, setPower] = useState(0);
  const [score, setScore] = useState(0);
  const [cpu, setCpu] = useState(0);
  const [shots, setShots] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);

  const restart = useCallback(() => {
    ballsRef.current = rack();
    setScore(0); setCpu(0); setShots(0); setOver(false); setPlaying(true); setPower(0);
  }, []);

  const shoot = useCallback(() => {
    const balls = ballsRef.current;
    const cue = balls[0];
    if (cue.potted) return;
    const p = Math.min(1, power / 100);
    if (p <= 0.02) return;
    cue.vx = Math.cos(angle) * p * 16;
    cue.vy = Math.sin(angle) * p * 16;
    setShots((n) => n + 1);
    setPower(0);
  }, [angle, power]);

  /* physics loop */
  useEffect(() => {
    if (!playing || over) return;
    let raf = 0;
    const step = () => {
      const balls = ballsRef.current;
      let moving = false;
      for (const b of balls) {
        if (b.potted) continue;
        b.x += b.vx; b.y += b.vy;
        b.vx *= 0.985; b.vy *= 0.985;
        if (Math.abs(b.vx) < 0.02) b.vx = 0;
        if (Math.abs(b.vy) < 0.02) b.vy = 0;
        if (b.vx || b.vy) moving = true;
        if (b.x < R_BALL || b.x > W - R_BALL) { b.vx *= -0.8; b.x = Math.max(R_BALL, Math.min(W - R_BALL, b.x)); }
        if (b.y < R_BALL || b.y > H - R_BALL) { b.vy *= -0.8; b.y = Math.max(R_BALL, Math.min(H - R_BALL, b.y)); }
        for (const p of POCKETS) {
          const d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < POCKET_R) {
            b.potted = true;
            if (b.points === 0) { setShots((n) => n + 2); }
            else setScore((v) => v + b.points);
            break;
          }
        }
      }
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], b = balls[j];
          if (a.potted || b.potted) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < R_BALL * 2 && d > 0) {
            const nx = dx / d, ny = dy / d;
            const overlap = R_BALL * 2 - d;
            a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
            b.x += nx * overlap / 2; b.y += ny * overlap / 2;
            const va = a.vx * nx + a.vy * ny;
            const vb = b.vx * nx + b.vy * ny;
            a.vx -= va * nx; a.vy -= va * ny;
            b.vx += vb * nx; b.vy += vb * ny;
          }
        }
      }
      if (!moving && !over) {
        const balls2 = ballsRef.current;
        if (balls2[0].potted) { balls2[0].potted = false; balls2[0].x = W * 0.25; balls2[0].y = H / 2; balls2[0].vx = 0; balls2[0].vy = 0; }
        /* computer opponent takes a shot */
        setTimeout(() => {
          const cue2 = ballsRef.current[0];
          const target = ballsRef.current.find((b) => !b.potted && b.points > 0);
          if (target) {
            const ang = Math.atan2(target.y - cue2.y, target.x - cue2.x) + (Math.random() - 0.5) * 0.25;
            cue2.vx = Math.cos(ang) * 11;
            cue2.vy = Math.sin(ang) * 11;
            setCpu((v) => v + Math.random() > 0.5 ? 3 : 0);
          }
        }, 700);
      }
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0b3d2c";
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "#7a4a1f"; ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, W - 14, H - 14);
        ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(W * 0.25, 20); ctx.lineTo(W * 0.25, H - 20); ctx.stroke();
        ctx.beginPath(); ctx.arc(W * 0.25, H / 2, 70, 0, Math.PI * 2); ctx.stroke();
        for (const p of POCKETS) {
          ctx.beginPath(); ctx.fillStyle = "#000"; ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2); ctx.fill();
        }
        /* aim line */
        const cueB = balls[0];
        if (!cueB.potted) {
          ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(cueB.x, cueB.y);
          ctx.lineTo(cueB.x + Math.cos(angle) * 90, cueB.y + Math.sin(angle) * 90); ctx.stroke();
          ctx.setLineDash([]);
        }
        for (const b of balls) {
          if (b.potted) continue;
          ctx.beginPath();
          ctx.fillStyle = b.colour;
          ctx.arc(b.x, b.y, b.points === 0 ? R_CUE : R_BALL, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1; ctx.stroke();
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, over, angle]);

  useEffect(() => {
    if (score >= 60 && !over) {
      setOver(true); setPlaying(false);
      void submitScore("snooker" as GameKey, score, score > cpu);
    }
  }, [score, cpu, over]);

  const keyboard = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") setAngle((a) => a - 0.08);
    if (e.key === "ArrowRight") setAngle((a) => a + 0.08);
    if (e.key === "ArrowUp") setPower((p) => Math.min(100, p + 8));
    if (e.key === "ArrowDown") setPower((p) => Math.max(0, p - 8));
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); shoot(); }
  };
  useEffect(() => {
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });

  return (
    <GameFrame
      title="Snooker Club"
      subtitle="Aim with ◀ ▶ (or arrow keys), set power with ▲ ▼, press Shoot to pot. Red = 3, Black = 7. Reach 60 points to win the frame."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={
        <>
          <Hud label="Your points" value={score} accent="#22c55e" />
          <Hud label="Computer" value={cpu} accent="#f87171" />
          <Hud label="Shots" value={shots} />
          <Hud label="Power" value={Math.round(power) + "%"} accent="#fbbf24" />
        </>
      }
    >
      <canvas ref={canvasRef} width={W} height={H} className="w-full" />
      <div className="bg-slate-900 p-3">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-white/60">AIM</span>
          <input type="range" min={-Math.PI} max={Math.PI} step={0.02} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="flex-1 accent-sky-400" aria-label="Aim angle" />
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-[11px] font-bold text-white/60">POWER</span>
          <input type="range" min={0} max={100} value={power} onChange={(e) => setPower(Number(e.target.value))} className="flex-1 accent-amber-400" aria-label="Shot power" />
        </div>
        <button type="button" onClick={shoot} className="mt-2.5 h-12 w-full rounded-full bg-emerald-600 text-[14px] font-extrabold text-white active:scale-[0.99]">
          Shoot
        </button>
        <TouchControls onLeft={() => setAngle((a) => a - 0.12)} onRight={() => setAngle((a) => a + 0.12)} onUp={() => setPower((p) => Math.min(100, p + 10))} onDown={() => setPower((p) => Math.max(0, p - 10))} onAction={shoot} actionLabel="Shoot" />
      </div>
      {over ? <ChallengeBanner game={"snooker" as GameKey} lastScore={score} /> : null}
    </GameFrame>
  );
}
