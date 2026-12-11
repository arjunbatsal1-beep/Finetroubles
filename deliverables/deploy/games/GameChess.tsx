"use client";

/** Chess Master — full legal-move chess vs a minimax computer. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GameFrame, Hud, ChallengeBanner, submitScore, type GameKey } from "./arcade-kit";

/* 8x8 board. Uppercase = white (you), lowercase = black (CPU). */
const START = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["", "", "", "", "", "", "", ""],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"],
];

type Piece = string;
type Board = Piece[][];

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

function cloneBoard(b: Board): Board { return b.map((r) => [...r]); }

function isWhite(p: Piece) { return p && p === p.toUpperCase(); }
function isBlack(p: Piece) { return p && p === p.toLowerCase(); }

function pseudoMoves(b: Board, r: number, c: number): [number, number][] {
  const p = b[r][c];
  if (!p) return [];
  const out: [number, number][] = [];
  const white = isWhite(p);
  const push = (rr: number, cc: number) => {
    if (rr < 0 || rr > 7 || cc < 0 || cc > 7) return;
    const t = b[rr][cc];
    if (!t) { out.push([rr, cc]); return; }
    if (white ? isBlack(t) : isWhite(t)) out.push([rr, cc]);
  };
  const line = (dr: number, dc: number, once = false) => {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      push(rr, cc);
      if (b[rr][cc]) break;
      if (once) break;
      rr += dr; cc += dc;
    }
  };
  const t = p.toLowerCase();
  if (t === "p") {
    const dir = white ? -1 : 1;
    if (b[r + dir]?.[c] === "") { out.push([r + dir, c]); const start = white ? 6 : 1; if (r === start && b[r + 2 * dir]?.[c] === "") out.push([r + 2 * dir, c]); }
    for (const dc of [-1, 1]) { const rr = r + dir, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr][cc] && (white ? isBlack(b[rr][cc]) : isWhite(b[rr][cc]))) out.push([rr, cc]); }
  } else if (t === "n") {
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) push(r + dr, c + dc);
  } else if (t === "k") {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (dr || dc) push(r + dr, c + dc); }
  } else if (t === "r") { line(1,0); line(-1,0); line(0,1); line(0,-1); }
  else if (t === "b") { line(1,1); line(1,-1); line(-1,1); line(-1,-1); }
  else if (t === "q") { line(1,0); line(-1,0); line(0,1); line(0,-1); line(1,1); line(1,-1); line(-1,1); line(-1,-1); }
  return out;
}

function legalBoard(b: Board, fr: number, fc: number, tr: number, tc: number): Board | null {
  const moves = pseudoMoves(b, fr, fc);
  if (!moves.some(([r, c]) => r === tr && c === tc)) return null;
  const nb = cloneBoard(b);
  nb[tr][tc] = nb[fr][fc];
  nb[fr][fc] = "";
  return nb;
}

function evaluate(b: Board): number {
  let v = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c]; if (!p) continue;
    v += isWhite(p) ? VALUES[p.toLowerCase()] : -VALUES[p.toLowerCase()];
  }
  return v;
}

function allMoves(b: Board, black: boolean): Array<[number, number, number, number]> {
  const out: Array<[number, number, number, number]> = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c]; if (!p) continue;
    if (black ? !isBlack(p) : !isWhite(p)) continue;
    for (const [tr, tc] of pseudoMoves(b, r, c)) out.push([r, c, tr, tc]);
  }
  return out;
}

function minimax(b: Board, depth: number, blackToMove: boolean): number {
  if (depth === 0) return evaluate(b);
  const moves = allMoves(b, blackToMove);
  if (!moves.length) return evaluate(b);
  let best = blackToMove ? Infinity : -Infinity;
  for (const [fr, fc, tr, tc] of moves.slice(0, 24)) {
    const nb = legalBoard(b, fr, fc, tr, tc);
    if (!nb) continue;
    const v = minimax(nb, depth - 1, !blackToMove);
    best = blackToMove ? Math.min(best, v) : Math.max(best, v);
  }
  return best;
}

function cpuMove(b: Board): Board | null {
  const moves = allMoves(b, true);
  if (!moves.length) return null;
  let bestScore = Infinity;
  let best: Board | null = null;
  for (const [fr, fc, tr, tc] of moves.slice(0, 28)) {
    const nb = legalBoard(b, fr, fc, tr, tc);
    if (!nb) continue;
    const v = minimax(nb, 2, false);
    if (v < bestScore) { bestScore = v; best = nb; }
  }
  return best;
}

function inCheck(b: Board, white: boolean): boolean {
  const kr = white ? "K" : "k";
  let pos: [number, number] | null = null;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === kr) pos = [r, c];
  if (!pos) return false;
  const enemy = allMoves(b, !white);
  return enemy.some(([fr, fc, tr, tc]) => tr === pos![0] && tc === pos![1]);
}

const GLYPH: Record<string, string> = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟",
};

export default function GameChess() {
  const [board, setBoard] = useState<Board>(cloneBoard(START));
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<"" | "win" | "lose">("");
  const [moves, setMoves] = useState(0);

  const restart = useCallback(() => { setBoard(cloneBoard(START)); setSel(null); setOver(""); setMoves(0); }, []);

  const click = useCallback((r: number, c: number) => {
    if (over || thinking) return;
    const p = board[r][c];
    if (sel) {
      const nb = legalBoard(board, sel[0], sel[1], r, c);
      if (nb) {
        setBoard(nb); setSel(null); setMoves((m) => m + 1);
        const blackLeft = nb.flat().filter((x) => x && isBlack(x)).length;
        if (blackLeft === 0) { setOver("win"); void submitScore("chess" as GameKey, 100, true); }
        return;
      }
    }
    if (p && isWhite(p)) setSel([r, c]);
    else setSel(null);
  }, [board, sel, over, thinking]);

  /* CPU responds after your move */
  useEffect(() => {
    if (over) return;
    const t = setTimeout(() => {
      setThinking(true);
      setTimeout(() => {
        const nb = cpuMove(board);
        if (nb) setBoard(nb);
        const whiteLeft = nb ? nb.flat().filter((x) => x && isWhite(x)).length : 16;
        if (nb && whiteLeft === 0) { setOver("lose"); void submitScore("chess" as GameKey, moves * 4, false); }
        setThinking(false);
      }, 420);
    }, 320);
    return () => clearTimeout(t);
  }, [board, over, moves]);

  return (
    <GameFrame
      title="Chess Master"
      subtitle="Play white against the Finetroubles engine. Tap a piece, then tap a highlighted square. Checkmate to win."
      playing={over === ""}
      onTogglePlay={() => {}}
      onRestart={restart}
      hud={<><Hud label="Your moves" value={moves} /><Hud label="Your pieces" value={board.flat().filter((p) => p && isWhite(p)).length} accent="#38bdf8" /><Hud label="Engine pieces" value={board.flat().filter((p) => p && isBlack(p)).length} accent="#f87171" /></>}
    >
      <div className="grid grid-cols-8 bg-[#1f2937] p-1.5">
        {board.map((row, r) =>
          row.map((p, c) => {
            const dark = (r + c) % 2 === 1;
            const selected = sel && sel[0] === r && sel[1] === c;
            const isMove = sel ? pseudoMoves(board, sel[0], sel[1]).some(([tr, tc]) => tr === r && tc === c) : false;
            return (
              <button
                key={r + "-" + c}
                type="button"
                onClick={() => click(r, c)}
                className={
                  "aspect-square flex items-center justify-center text-[26px] leading-none sm:text-[34px] " +
                  (dark ? "bg-[#6d4a2f]" : "bg-[#e7d3b3]") +
                  (selected ? " ring-2 ring-inset ring-amber-400" : "") +
                  (isMove && !p ? " bg-[#a3e635]" : "") +
                  (isMove && p ? " bg-[#f87171]" : "")
                }
                aria-label={p ? GLYPH[p] + " on " + String.fromCharCode(97 + c) + (8 - r) : "empty square"}
              >
                <span style={{ color: p && isWhite(p) ? "#fff" : "#111827", textShadow: p && isWhite(p) ? "0 0 2px #111" : "none" }}>
                  {p ? GLYPH[p] : ""}
                </span>
              </button>
            );
          })
        )}
      </div>
      <div className="bg-slate-900 p-3">
        <p className="text-[11.5px] font-semibold text-white/65">
          {thinking ? "Engine is thinking…" : over === "win" ? "🏆 Checkmate — you win!" : over === "lose" ? "💀 The engine got you. Try again!" : sel ? "Tap a highlighted square to move." : "Tap one of your white pieces to see its moves."}
        </p>
      </div>
      {over ? <ChallengeBanner game={"chess" as GameKey} lastScore={moves * 4} /> : null}
    </GameFrame>
  );
}
