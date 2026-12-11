"use client";

/** Sniper Ops — scope-based precision shooting, bonus for headshots. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const W = 800, H = 480;

type Target = { x: number; y: number; r: number; speed: number; kind: "target" | "hostage"; dir: number };

export default function GameSniper() {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const targets = useRef<Target[]>([]);
  const [score, setScore] = useState(0);
  const [ammo, setAmmo] = useState(12);
  const [hits, setHits] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);
  const [reload, setReload] = useState(false);
  const [scope, setScope] = useState({ x: W / 2, y: H / 2 });

  const restart = useCallback(() => {
    targets.current = [];
    setScore(0); setAmmo(12); setHits(0); setPlaying(true); setOver(false); setReload(false);
  }, []);

  useEffect(() => {
    if (!playing || over) return;
    const spawn = setInterval(() => {
      if (targets.current.length < 6) {
        const kind = Math.random() > 0.82 ? "hostage" : "target";
        targets.current.push({
          x: 80 + Math.random() * (W - 160),
          y: 80 + Math.random() * (H - 160),
          r: kind === "hostage" ? 18 : 14 + Math.random() * 10,
          speed: 0.6 + Math.random() * 1.6,
          kind, dir: Math.random() > 0.5 ? 1 : -1,
        });
      }
    }, 700);
    return () => clearInterval(spawn);
  }, [playing, over]);

  useEffect(() => {
    if (!playing || over) return;
    let raf = 0;
    const step = () => {
      for (const t of targets.current) {
        t.x += t.speed * t.dir;
        if (t.x < 60 || t.x > W - 60) t.dir *= -1;
        t.y += Math.sin(Date.now() / 600 + t.x / 40) * 1.2;
      }
      const ctx = cv.current?.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0d1f14"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#152b1e";
        for (let i = 0; i < 12; i++) ctx.fillRect((i * 97) % W, (i * 61) % H, 70, 26);
        for (const t of targets.current) {
          ctx.beginPath();
          ctx.fillStyle = t.kind === "hostage" ? "#38bdf8" : "#dc2626";
          ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
          if (t.kind === "target") { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(t.x, t.y - t.r * 0.4, t.r * 0.28, 0, Math.PI * 2); ctx.fill(); }
        }
        /* scope */
        ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(scope.x, scope.y, 34, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(scope.x - 46, scope.y); ctx.lineTo(scope.x + 46, scope.y); ctx.moveTo(scope.x, scope.y - 46); ctx.lineTo(scope.x, scope.y + 46); ctx.stroke();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, over, scope]);

  const shoot = (mx: number, my: number) => {
    if (reload || over) return;
    setAmmo((a) => a - 1);
    let hitIndex = -1;
    targets.current.forEach((t, i) => {
      if (Math.hypot(t.x - mx, t.y - my) <= t.r + 6) hitIndex = i;
    });
    if (hitIndex >= 0) {
      const t = targets.current[hitIndex];
      if (t.kind === "hostage") { setScore((v) => Math.max(0, v - 30)); notify.error("Hostage hit! −30"); }
      else { setScore((v) => v + 25); setHits((h) => h + 1); }
      targets.current.splice(hitIndex, 1);
    }
    if (ammo <= 1) { setReload(true); setTimeout(() => { setAmmo(12); setReload(false); }, 1400); }
  };

  useEffect(() => {
    if (!over && score >= 300) { setOver(true); setPlaying(false); void submitScore("sniper" as GameKey, score, true); }
  }, [score, over]);

  useEffect(() => {
    const mm = (e: MouseEvent) => {
      const r = cv.current?.getBoundingClientRect();
      if (!r) return;
      setScope({ x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H });
    };
    const cd = (e: MouseEvent) => {
      const r = cv.current?.getBoundingClientRect();
      if (!r) return;
      shoot(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
    };
    window.addEventListener("mousemove", mm);
    window.addEventListener("click", cd);
    return () => { window.removeEventListener("mousemove", mm); window.removeEventListener("click", cd); };
  });

  return (
    <GameFrame
      title="Sniper Ops"
      subtitle="Move the scope with your finger/mouse and tap to fire. Red targets = +25, hit a blue hostage and you lose 30. Reach 300 to win."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Score" value={score} accent="#22c55e" /><Hud label="Hits" value={hits} /><Hud label="Ammo" value={reload ? "Reloading…" : ammo} accent={ammo < 4 ? "#f87171" : undefined} /></>}
    >
      <canvas ref={cv} width={W} height={H} className="w-full cursor-crosshair" />
      <div className="bg-slate-900 p-3">
        <button type="button" onClick={() => { setAmmo(12); setReload(false); }} disabled={!reload} className="h-11 w-full rounded-full bg-amber-600 text-[13px] font-extrabold text-white disabled:opacity-40">
          {reload ? "Reloading…" : "Reload ammo"}
        </button>
      </div>
      {over ? <ChallengeBanner game={"sniper" as GameKey} lastScore={score} /> : null}
    </GameFrame>
  );
}
