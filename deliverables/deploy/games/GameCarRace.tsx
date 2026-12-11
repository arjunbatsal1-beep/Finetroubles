"use client";

/** Nitro Highway — endless hi-tech car race, dodge traffic, hit nitro. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const W = 440, H = 620;

type Car = { lane: number; y: number };
type Traffic = { lane: number; y: number; colour: string };

const LANES = [W * 0.22, W * 0.42, W * 0.62, W * 0.82];
const COLOURS = ["#ef4444", "#3b82f6", "#a855f7", "#f59e0b", "#14b8a6"];

function drawCar(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string, w = 44, h = 78) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect?.(x - w / 2, y - h / 2, w, h, 10);
  ctx.fill();
  ctx.fillStyle = "rgba(15,23,42,0.55)";
  ctx.fillRect(x - w / 2 + 6, y - h / 2 + 12, w - 12, 18);
  ctx.fillRect(x - w / 2 + 6, y + h / 2 - 24, w - 12, 16);
}

export default function GameCarRace() {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const player = useRef<Car>({ lane: 1, y: H - 110 });
  const traffic = useRef<Traffic[]>([]);
  const road = useRef(0);
  const nitro = useRef(0);
  const [lane, setLane] = useState(1);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [speedLevel, setSpeedLevel] = useState(1);
  const [nitroPct, setNitroPct] = useState(100);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);
  const [boosting, setBoosting] = useState(false);

  const restart = useCallback(() => {
    player.current = { lane: 1, y: H - 110 };
    traffic.current = [];
    road.current = 0;
    setScore(0); setSpeedLevel(1); setNitroPct(100); setPlaying(true); setOver(false);
  }, []);

  const changeLane = useCallback((dir: -1 | 1) => {
    const next = Math.max(0, Math.min(3, player.current.lane + dir));
    player.current.lane = next;
    setLane(next);
  }, []);

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") changeLane(-1);
      if (e.key === "ArrowRight" || e.key === "d") changeLane(1);
      if (e.key === "Shift" || e.key === " ") setBoosting(true);
    };
    const ku = (e: KeyboardEvent) => { if (e.key === "Shift" || e.key === " ") setBoosting(false); };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [changeLane]);

  useEffect(() => {
    if (!playing || over) return;
    let raf = 0;
    let spawn = 0;
    const step = () => {
      const boost = boosting && nitroPct > 0;
      if (boost) { nitroPct > 0 && setNitroPct((n) => Math.max(0, n - 1.4)); }
      const spd = (4 + speedLevel * 1.1) * (boost ? 1.9 : 1);
      road.current += spd;

      spawn += 1;
      if (spawn % 26 === 0) {
        const laneIdx = Math.floor(Math.random() * 4);
        traffic.current.push({ lane: laneIdx, y: -90, colour: COLOURS[Math.floor(Math.random() * COLOURS.length)] });
      }
      for (const t of traffic.current) t.y += spd;
      traffic.current = traffic.current.filter((t) => t.y < H + 120);

      /* score + level */
      setScore((v) => v + Math.round(spd * 0.35));
      setSpeedLevel(1 + Math.floor(score / 700));

      /* collision */
      const p = player.current;
      const px = LANES[p.lane];
      for (const t of traffic.current) {
        if (Math.abs(LANES[t.lane] - px) < 38 && Math.abs(t.y - p.y) < 70) {
          setOver(true); setPlaying(false);
          setBest((b) => Math.max(b, score));
          void submitScore("carrace" as GameKey, score, false);
          break;
        }
      }

      const ctx = cv.current?.getContext("2d");
      if (ctx) {
        ctx.fillStyle = boost ? "#1f2937" : #2b2f36;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 4;
        ctx.setLineDash([34, 26]);
        for (let i = 1; i < 4; i++) {
          const x = (LANES[i - 1] + LANES[i]) / 2;
          const offset = (road.current % 60);
          ctx.beginPath();
          ctx.moveTo(x, -60 + offset);
          ctx.lineTo(x, H + 60 + offset);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = "#16a34a";
        ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);
        for (const t of traffic.current) drawCar(ctx, LANES[t.lane], t.y, t.colour);
        if (boost) {
          ctx.fillStyle = "rgba(251,191,36,0.85)";
          ctx.fillRect(px - 12, p.y + 40, 24, 22 + Math.random() * 16);
        }
        drawCar(ctx, px, p.y, boost ? "#fbbf24" : "#38bdf8", 46, 82);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, over, speedLevel, score, boosting, nitroPct]);

  const tap = (dir: -1 | 1) => changeLane(dir);

  return (
    <GameFrame
      title="Nitro Highway"
      subtitle="Dodge traffic at speed, grab nitro (Shift / tap NITRO) and beat your distance. Four lanes, endless traffic."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Distance" value={score} accent="#38bdf8" /><Hud label="Speed level" value={speedLevel} accent="#fbbf24" /><Hud label="Nitro" value={Math.round(nitroPct) + "%"} accent="#a855f7" /><Hud label="Best" value={Math.max(best, score)} /></>}
    >
      <canvas ref={cv} width={W} height={H} className="mx-auto w-full max-w-[440px]" />
      <div className="bg-slate-900 p-3">
        <TouchControls onLeft={() => tap(-1)} onRight={() => tap(1)} onAction={() => setBoosting((b) => !b)} actionLabel="NITRO" />
      </div>
      {over ? <ChallengeBanner game={"carrace" as GameKey} lastScore={score} /> : null}
    </GameFrame>
  );
}
