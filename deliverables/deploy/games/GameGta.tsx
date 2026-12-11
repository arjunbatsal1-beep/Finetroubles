"use client";

/** Vice Streets — open-city arcade chase (GTA-inspired, original assets). */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const CITY_W = 1600, CITY_H = 1200;
const VIEW_W = 800, VIEW_H = 500;

type Car = { x: number; y: number; angle: number; speed: number };
type Cop = { x: number; y: number; angle: number };

export default function GameViceStreets() {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const car = useRef<Car>({ x: CITY_W / 2, y: CITY_H / 2, angle: 0, speed: 0 });
  const cops = useRef<Cop[]>([]);
  const keys = useRef<Record<string, boolean>>({});
  const [wanted, setWanted] = useState(0);
  const [score, setScore] = useState(0);
  const [busted, setBusted] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);
  const [heat, setHeat] = useState(0);

  const restart = useCallback(() => {
    car.current = { x: CITY_W / 2, y: CITY_H / 2, angle: 0, speed: 0 };
    cops.current = [];
    setWanted(0); setScore(0); setBusted(false); setPlaying(true); setOver(false); setHeat(0);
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
    let raf = 0;

    /* spawn a cop when heat rises */
    const copTimer = setInterval(() => {
      if (cops.current.length < wanted + 1) {
        cops.current.push({
          x: car.current.x + (Math.random() - 0.5) * 900,
          y: car.current.y + (Math.random() - 0.5) * 900,
          angle: Math.random() * Math.PI * 2,
        });
      }
    }, 3000);

    const step = () => {
      const c = car.current;
      const accel = keys.current["ArrowUp"] || keys.current["w"] ? 0.34 : 0;
      const brake = keys.current["ArrowDown"] || keys.current["s"];
      if (keys.current["ArrowLeft"] || keys.current["a"]) c.angle -= 0.055 * (0.4 + Math.abs(c.speed) / 6);
      if (keys.current["ArrowRight"] || keys.current["d"]) c.angle += 0.055 * (0.4 + Math.abs(c.speed) / 6);
      c.speed += accel;
      if (brake) c.speed *= 0.93;
      c.speed *= 0.985;
      c.speed = Math.max(-3.4, Math.min(11, c.speed));
      c.x += Math.cos(c.angle) * c.speed;
      c.y += Math.sin(c.angle) * c.speed;
      c.x = Math.max(30, Math.min(CITY_W - 30, c.x));
      c.y = Math.max(30, Math.min(CITY_H - 30, c.y));

      /* pickups raise score + heat */
      setScore((v) => v + Math.round(Math.abs(c.speed) * 0.22));

      /* cops chase */
      for (const cop of cops.current) {
        const dx = c.x - cop.x, dy = c.y - cop.y;
        const d = Math.hypot(dx, dy) || 1;
        cop.angle = Math.atan2(dy, dx);
        cop.x += Math.cos(cop.angle) * 2.9;
        cop.y += Math.sin(cop.angle) * 2.9;
        if (d < 34) {
          setBusted(true); setPlaying(false); setOver(true);
          void submitScore("gta" as GameKey, score, false);
          break;
        }
      }
      cops.current = cops.current.filter((cop) => Math.hypot(cop.x - c.x, cop.y - c.y) < 1200);

      /* wanted level rises with distance travelled fast */
      setHeat((h) => Math.min(5, Math.floor(score / 500)));
      if (cops.current.length === 0 && score > 200) setWanted(Math.min(5, 1 + Math.floor(score / 900)));

      /* camera + render */
      const ctx = cv.current?.getContext("2d");
      if (ctx) {
        const camX = c.x - VIEW_W / 2, camY = c.y - VIEW_H / 2;
        ctx.fillStyle = "#2b2f36";
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        /* city grid blocks */
        ctx.fillStyle = "#3d444d";
        for (let bx = 0; bx < 6; bx++) for (let by = 0; by < 5; by++) {
          const x = bx * 260 + 40 - camX, y = by * 230 + 40 - camY;
          if (x > -230 && x < VIEW_W && y > -210 && y < VIEW_H) ctx.fillRect(x, y, 200, 170);
        }
        /* roads */
        ctx.strokeStyle = "#57606b"; ctx.lineWidth = 60;
        for (let bx = 0; bx < 6; bx++) {
          const x = bx * 260 + 140 - camX;
          ctx.beginPath(); ctx.moveTo(x, -camY); ctx.lineTo(x, CITY_H - camY); ctx.stroke();
        }
        for (let by = 0; by < 5; by++) {
          const y = by * 230 + 125 - camY;
          ctx.beginPath(); ctx.moveTo(-camX, y); ctx.lineTo(CITY_W - camX, y); ctx.stroke();
        }
        /* pickups */
        ctx.fillStyle = "#fbbf24";
        for (let i = 0; i < 12; i++) {
          const px = ((i * 313) % CITY_W) - camX, py = ((i * 197) % CITY_H) - camY;
          if (px > 0 && px < VIEW_W && py > 0 && py < VIEW_H) { ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill(); }
        }
        /* player car */
        const sx = VIEW_W / 2, sy = VIEW_H / 2;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(c.angle);
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath(); ctx.roundRect?.(-24, -13, 48, 26, 6); ctx.fill();
        ctx.fillStyle = "#0f172a"; ctx.fillRect(-8, -9, 16, 18);
        ctx.restore();
        /* cops */
        for (const cop of cops.current) {
          const cx = cop.x - camX, cy = cop.y - camY;
          if (cx < -40 || cx > VIEW_W + 40 || cy < -40 || cy > VIEW_H + 40) continue;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(cop.angle);
          ctx.fillStyle = "#1e3a8a";
          ctx.beginPath(); ctx.roundRect?.(-22, -12, 44, 24, 6); ctx.fill();
          ctx.fillStyle = "#f8fafc"; ctx.fillRect(-6, -9, 12, 18);
          ctx.restore();
        }
        /* heat vignette */
        if (cops.current.length > 0) {
          ctx.strokeStyle = "rgba(239,68,68," + Math.min(0.55, cops.current.length * 0.12) + ")";
          ctx.lineWidth = 16; ctx.strokeRect(0, 0, VIEW_W, VIEW_H);
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); clearInterval(copTimer); };
  }, [playing, over, score, wanted]);

  const tap = (k: string) => { keys.current[k] = true; setTimeout(() => { keys.current[k] = false; }, 140); };

  return (
    <GameFrame
      title="Vice Streets"
      subtitle="Drive the city, dodge the police. Speed raises your score and your wanted level — survive as long as you can."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Score" value={score} accent="#38bdf8" /><Hud label="Wanted level" value={"★".repeat(wanted) || "—"} accent="#f87171" /><Hud label="Cops chasing" value={copsCount(wanted)} accent="#fbbf24" /></>}
    >
      <canvas ref={cv} width={VIEW_W} height={VIEW_H} className="w-full" />
      <div className="bg-slate-900 p-3">
        <TouchControls onLeft={() => tap("ArrowLeft")} onRight={() => tap("ArrowRight")} onUp={() => tap("ArrowUp")} onDown={() => tap("ArrowDown")} onAction={() => tap("ArrowUp")} actionLabel="Accelerate" />
      </div>
      {over ? (
        <div className="bg-slate-900 p-4">
          <p className="rounded-xl bg-rose-500 p-3 text-center text-[14px] font-extrabold text-white">🚔 Busted! Final score: {score}</p>
          <ChallengeBanner game={"gta" as GameKey} lastScore={score} />
        </div>
      ) : null}
    </GameFrame>
  );
}

function copsCount(wanted: number) { return Math.max(0, wanted); }
