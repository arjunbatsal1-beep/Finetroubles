"use client";

/** Flight Simulator — 3D-perspective runway flight, dodge gates, land safely. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const W = 800, H = 480;

export default function GameFlight() {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const plane = useRef({ x: W / 2, y: H * 0.55, tilt: 0 });
  const gates = useRef<Array<{ x: number; z: number; passed: boolean }>>([]);
  const keys = useRef<Record<string, boolean>>({});
  const [alt, setAlt] = useState(2000);
  const [score, setScore] = useState(0);
  const [fuel, setFuel] = useState(100);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [msg, setMsg] = useState("");
  const [last, setLast] = useState(0);

  const restart = useCallback(() => {
    plane.current = { x: W / 2, y: H * 0.55, tilt: 0 };
    gates.current = [];
    setAlt(2000); setScore(0); setFuel(100); setOver(false); setPlaying(true); setMsg("");
  }, []);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => { keys.current[e.key] = true; };
    const ku = (e: KeyboardEvent) => { keys.current[e.key] = false; };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  useEffect(() => {
    if (!playing || over) return;
    const fuelTick = setInterval(() => setFuel((f) => { if (f <= 1) { setOver(true); setPlaying(false); setMsg("Out of fuel!"); return 0; } return f - 0.6; }), 700);
    return () => clearInterval(fuelTick);
  }, [playing, over]);

  useEffect(() => {
    if (!playing || over) return;
    let raf = 0;
    const step = () => {
      const p = plane.current;
      const sp = keys.current["Shift"] ? 8 : 5;
      if (keys.current["ArrowLeft"] || keys.current["a"]) p.x -= sp;
      if (keys.current["ArrowRight"] || keys.current["d"]) p.x += sp;
      if (keys.current["ArrowUp"] || keys.current["w"]) { p.y -= sp * 0.8; setAlt((a) => Math.min(12000, a + 45)); }
      if (keys.current["ArrowDown"] || keys.current["s"]) { p.y += sp * 0.8; setAlt((a) => Math.max(180, a - 45)); }
      p.x = Math.max(40, Math.min(W - 40, p.x));
      p.y = Math.max(120, Math.min(H - 70, p.y));

      /* spawn gates */
      if (gates.current.length < 5 || gates.current[gates.current.length - 1].z < 300) {
        gates.current.push({ x: 100 + Math.random() * (W - 200), z: 2200, passed: false });
      }
      for (const g of gates.current) g.z -= sp * 6;
      gates.current = gates.current.filter((g) => g.z > -100);

      /* gate scoring + crash */
      for (const g of gates.current) {
        if (!g.passed && g.z < 200) {
          g.passed = true;
          if (Math.abs(p.x - g.x) < 90) { setScore((v) => v + 120); setFuel((f) => Math.min(100, f + 8)); }
          else { setOver(true); setPlaying(false); setMsg("You missed a gate and lost control!"); void submitScore("flight" as GameKey, score, false); }
        }
      }

      const ctx = cv.current?.getContext("2d");
      if (ctx) {
        /* sky gradient */
        const grd = ctx.createLinearGradient(0, 0, 0, H);
        grd.addColorStop(0, "#0c1a3a"); grd.addColorStop(0.55, "#3b6fb5"); grd.addColorStop(1, "#a8c7e8");
        ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
        /* clouds */
        for (let i = 0; i < 6; i++) {
          const cy = 60 + i * 55 + ((Date.now() / 60 + i * 130) % 60);
          ctx.fillStyle = "rgba(255,255,255,0.22)";
          ctx.beginPath(); ctx.ellipse((i * 150 + Date.now() / 22) % W, cy, 90, 22, 0, 0, Math.PI * 2); ctx.fill();
        }
        /* horizon + ground */
        ctx.fillStyle = "#2f4f2a"; ctx.fillRect(0, H * 0.62, W, H * 0.38);
        /* perspective runway */
        ctx.fillStyle = "#3b3b3b";
        ctx.beginPath(); ctx.moveTo(W / 2 - 30, H * 0.62); ctx.lineTo(W / 2 - 200, H); ctx.lineTo(W / 2 + 200, H); ctx.lineTo(W / 2 + 30, H * 0.62); ctx.fill();
        /* gates */
        for (const g of gates.current) {
          if (g.z <= 0) continue;
          const scale = 900 / g.z;
          const gx = W / 2 + (g.x - W / 2) * scale * 0.55;
          const gy = H * 0.55 - (alt - 2000) * 0.004 + 40 * scale;
          const gw = 130 * scale, gh = 90 * scale;
          if (gy > H || gy < -50) continue;
          ctx.strokeStyle = Math.abs(p.x - g.x) < 90 ? "#22c55e" : "#ef4444";
          ctx.lineWidth = 5 * scale;
          ctx.beginPath(); ctx.moveTo(gx - gw / 2, gy - gh); ctx.lineTo(gx - gw / 2, gy); ctx.lineTo(gx + gw / 2, gy); ctx.lineTo(gx + gw / 2, gy - gh); ctx.stroke();
        }
        /* plane */
        const px = p.x, py = p.y;
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath(); ctx.moveTo(px, py - 14); ctx.lineTo(px + 26, py + 8); ctx.lineTo(px, py + 4); ctx.lineTo(px - 26, py + 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.beginPath(); ctx.arc(px, py - 6, 5, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, over, alt, score]);

  const tap = (dir: string) => { keys.current[dir] = true; setTimeout(() => { keys.current[dir] = false; }, 140); };

  return (
    <GameFrame
      title="Flight Simulator"
      subtitle="Steer the jet through the green gates to refuel and score. Miss a gate and you lose control. Shift = boost."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Altitude" value={Math.round(alt) + " ft"} accent="#38bdf8" /><Hud label="Score" value={score} accent="#22c55e" /><Hud label="Fuel" value={Math.round(fuel) + "%"} accent={fuel < 30 ? "#f87171" : "#fbbf24"} /></>}
    >
      <canvas ref={cv} width={W} height={H} className="w-full" />
      <div className="bg-slate-900 p-3">
        <TouchControls onLeft={() => tap("ArrowLeft")} onRight={() => tap("ArrowRight")} onUp={() => tap("ArrowUp")} onDown={() => tap("ArrowDown")} onAction={() => tap("Shift")} actionLabel="Boost" />
      </div>
      {over ? (
        <div className="bg-slate-900 p-4">
          <p className="rounded-xl bg-rose-500 p-3 text-center text-[14px] font-extrabold text-white">{msg}</p>
          <ChallengeBanner game={"flight" as GameKey} lastScore={score} />
        </div>
      ) : null}
    </GameFrame>
  );
}
