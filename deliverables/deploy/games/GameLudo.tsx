"use client";

/** Ludo Royale — classic 4-player ludo vs three computer players. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

const COLOURS = ["#ef4444", "#22c55e", "#3b82f6", "#eab308"];
const NAMES = ["You", "Green CPU", "Blue CPU", "Yellow CPU"];

export default function GameLudo() {
  const [dice, setDice] = useState(6);
  const [turn, setTurn] = useState(0);
  const [positions, setPositions] = useState([0, 0, 0, 0]);
  const [rolled, setRolled] = useState(false);
  const [log, setLog] = useState<string[]>(["Roll the dice to start!"]);
  const [winner, setWinner] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const roll = useCallback(() => {
    const value = 1 + Math.floor(Math.random() * 6);
    setDice(value);
    setRolled(true);
    return value;
  }, []);

  const move = useCallback((player: number, steps: number) => {
    setPositions((p) => {
      const next = [...p];
      next[player] = Math.min(57, next[player] + steps);
      if (next[player] === 57 && player === 0) { setWinner(0); setOver(true); setPlaying(false); void submitScore("ludo" as GameKey, 57, true); }
      if (next[player] === 57 && player !== 0) { setWinner(player); setOver(true); setPlaying(false); void submitScore("ludo" as GameKey, positions[0], false); }
      return next;
    });
    setLog((l) => [NAMES[player] + " moved " + steps + " step" + (steps > 1 ? "s" : ""), ...l].slice(0, 8));
  }, [positions]);

  const nextTurn = useCallback(() => setTurn((t) => (t + 1) % 4), []);

  const onRoll = useCallback(() => {
    if (rolled || over || turn !== 0) return;
    const value = roll();
    setRolled(true);
    timerRef.current = setTimeout(() => { move(0, value); setRolled(false); nextTurn(); }, 700);
  }, [rolled, over, turn, roll, move, nextTurn]);

  /* computer turns */
  useEffect(() => {
    if (turn === 0 || over || !playing) return;
    const t = setTimeout(() => {
      const value = roll();
      setTimeout(() => {
        move(turn, value);
        setRolled(false);
        nextTurn();
      }, 800);
    }, 900);
    return () => clearTimeout(t);
  }, [turn, over, playing, roll, move, nextTurn]);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  /* board coordinates: 4 tracks around a square */
  const trackPos = (player: number, pos: number) => {
    const size = 320;
    const cell = size / 14;
    const cx = 60 + cell / 2, cy = 60 + cell / 2;
    let x = cx, y = cy;
    if (pos === 0) { return { x: 40 + player * 14, y: 40 + player * 14 }; }
    const total = 56;
    const t = pos;
    /* simple square track path */
    const per = 14;
    const side = Math.floor((t - 1) / per);
    const step = (t - 1) % per;
    if (player === 0) { x = cx - cell * 6 + step * cell; y = cy + cell * 6; }
    else if (player === 1) { x = cx - cell * 6 + step * cell; y = cy - cell * 6; }
    else if (player === 2) { x = cx + cell * 6; y = cy - cell * 6 + step * cell; }
    else { x = cx - cell * 6; y = cy - cell * 6 + step * cell; }
    return { x, y };
  };

  return (
    <GameFrame
      title="Ludo Royale"
      subtitle="Roll the dice, race all four tokens home before the computer players. Reach 57 to win."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={() => { setPositions([0, 0, 0, 0]); setTurn(0); setWinner(null); setOver(false); setPlaying(true); setLog(["Roll the dice to start!"]); }}
      hud={<>{COLOURS.map((c, i) => <Hud key={i} label={NAMES[i]} value={positions[i] + "/57"} accent={c} />)}</>}
    >
      <div className="bg-gradient-to-br from-[#13294b] to-[#1c5d99] p-4">
        <svg viewBox="0 0 440 440" className="mx-auto w-full max-w-[440px]">
          <rect x="10" y="10" width="420" height="420" rx="16" fill="#f8fafc" />
          <rect x="30" y="30" width="110" height="110" rx="10" fill={COLOURS[0]} opacity="0.85" />
          <rect x="300" y="30" width="110" height="110" rx="10" fill={COLOURS[1]} opacity="0.85" />
          <rect x="30" y="300" width="110" height="110" rx="10" fill={COLOURS[2]} opacity="0.85" />
          <rect x="300" y="300" width="110" height="110" rx="10" fill={COLOURS[3]} opacity="0.85" />
          <rect x="150" y="150" width="140" height="140" fill="#fff" stroke="#cbd5e1" />
          {COLOURS.map((c, i) => {
            const p = trackPos(i, positions[i]);
            return <circle key={i} cx={p.x} cy={p.y} r="13" fill={c} stroke="#0f172a" strokeWidth="2" />;
          })}
          {dice && (
            <g>
              <rect x="185" y="185" width="70" height="70" rx="14" fill="#fff" stroke="#0f172a" strokeWidth="3" />
              <text x="220" y="234" textAnchor="middle" fontSize="42" fontWeight="900" fill="#0f172a">{dice}</text>
            </g>
          )}
        </svg>
      </div>
      <div className="bg-slate-900 p-4">
        <button
          type="button"
          onClick={onRoll}
          disabled={rolled || over || turn !== 0}
          className="h-14 w-full rounded-full bg-amber-500 text-[15px] font-extrabold text-white transition active:scale-[0.99] disabled:opacity-45"
        >
          {turn === 0 ? (rolled ? "Moving…" : "🎲 Roll the dice") : NAMES[turn] + " is thinking…"}
        </button>
        <div className="mt-3 max-h-28 space-y-1 overflow-y-auto rounded-xl bg-white/5 p-2.5">
          {log.map((entry, i) => (
            <p key={i} className="text-[11px] font-semibold text-white/70">• {entry}</p>
          ))}
        </div>
        {winner !== null ? (
          <p className={"mt-3 rounded-xl p-3 text-center text-[14px] font-extrabold " + (winner === 0 ? "bg-emerald-500 text-white" : "bg-rose-500 text-white")}>
            {winner === 0 ? "🏆 You win the game!" : NAMES[winner] + " wins this round."}
          </p>
        ) : null}
      </div>
      {over ? <ChallengeBanner game={"ludo" as GameKey} lastScore={positions[0]} /> : null}
    </GameFrame>
  );
}
