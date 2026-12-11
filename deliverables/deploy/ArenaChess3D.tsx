"use client";

/** Chess Master 3D — Three.js rendered board, full legal moves, minimax engine. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GameFrame, Hud, ChallengeBanner, submitScore } from "@/components/ArcadeKit";

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
type Board = string[][];

const START: Board = [
  ["r","n","b","q","k","b","n","r"],
  ["p","p","p","p","p","p","p","p"],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["P","P","P","P","P","P","P","P"],
  ["R","N","B","Q","K","B","N","R"],
];

function clone(b: Board) { return b.map((r) => [...r]); }
function isWhite(p: string) { return p && p === p.toUpperCase(); }
function isBlack(p: string) { return p && p === p.toLowerCase(); }

function pseudo(b: Board, r: number, c: number): [number, number][] {
  const p = b[r][c]; if (!p) return [];
  const out: [number, number][] = [];
  const white = isWhite(p);
  const push = (rr: number, cc: number) => {
    if (rr < 0 || rr > 7 || cc < 0 || cc > 7) return;
    const t = b[rr][cc];
    if (!t) { out.push([rr, cc]); return; }
    if (white ? isBlack(t) : isWhite(t)) out.push([rr, cc]);
  };
  const line = (dr: number, dc: number) => {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { push(rr, cc); if (b[rr][cc]) break; rr += dr; cc += dc; }
  };
  const t = p.toLowerCase();
  if (t === "p") {
    const dir = white ? -1 : 1;
    if (b[r + dir]?.[c] === "") { out.push([r + dir, c]); const s = white ? 6 : 1; if (r === s && b[r + 2 * dir]?.[c] === "") out.push([r + 2 * dir, c]); }
    for (const dc of [-1, 1]) { const rr = r + dir, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr][cc] && (white ? isBlack(b[rr][cc]) : isWhite(b[rr][cc]))) out.push([rr, cc]); }
  } else if (t === "n") { for (const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) push(r+dr,c+dc); }
  else if (t === "k") { for (let dr=-1;dr<=1;dr++) for (let dc=-1;dc<=1;dc++) { if(dr||dc) push(r+dr,c+dc); } }
  else if (t === "r") { line(1,0); line(-1,0); line(0,1); line(0,-1); }
  else if (t === "b") { line(1,1); line(1,-1); line(-1,1); line(-1,-1); }
  else { line(1,0); line(-1,0); line(0,1); line(0,-1); line(1,1); line(1,-1); line(-1,1); line(-1,-1); }
  return out;
}

function legal(b: Board, fr: number, fc: number, tr: number, tc: number): Board | null {
  if (!pseudo(b, fr, fc).some(([r, c]) => r === tr && c === tc)) return null;
  const nb = clone(b);
  nb[tr][tc] = nb[fr][fc]; nb[fr][fc] = "";
  return nb;
}

function evalBoard(b: Board) {
  let v = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b[r][c]; if (p) v += isWhite(p) ? VALUES[p.toLowerCase()] : -VALUES[p.toLowerCase()]; }
  return v;
}
function allMoves(b: Board, black: boolean) {
  const out: [number, number, number, number][] = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b[r][c]; if (!p) continue; if (black ? !isBlack(p) : !isWhite(p)) continue; for (const [tr, tc] of pseudo(b, r, c)) out.push([r, c, tr, tc]); }
  return out;
}
function minimax(b: Board, d: number, black: boolean): number {
  if (d === 0) return evalBoard(b);
  const mv = allMoves(b, black);
  if (!mv.length) return evalBoard(b);
  let best = black ? Infinity : -Infinity;
  for (const [fr, fc, tr, tc] of mv.slice(0, 22)) {
    const nb = legal(b, fr, fc, tr, tc); if (!nb) continue;
    const v = minimax(nb, d - 1, !black);
    best = black ? Math.min(best, v) : Math.max(best, v);
  }
  return best;
}
function cpuBest(b: Board): Board | null {
  const mv = allMoves(b, true); if (!mv.length) return null;
  let best = Infinity, out: Board | null = null;
  for (const [fr, fc, tr, tc] of mv.slice(0, 26)) {
    const nb = legal(b, fr, fc, tr, tc); if (!nb) continue;
    const v = minimax(nb, 2, false);
    if (v < best) { best = v; out = nb; }
  }
  return out;
}

const GLYPH: Record<string, string> = { K:"♔",Q:"♕",R:"♖",B:"♗",N:"♘",P:"♙",k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟" };

export default function ArenaChess3D() {
  const mount = useRef<HTMLDivElement | null>(null);
  const [board, setBoard] = useState<Board>(clone(START));
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<"" | "win" | "lose">("");
  const [moves, setMoves] = useState(0);
  const boardRef = useRef<Board>(clone(START));
  const selRef = useRef<[number, number] | null>(null);
  const hoverRef = useRef<{ r: number; c: number } | null>(null);
  const meshes = useRef<THREE.Mesh[]>([]);
  const pickables = useRef<THREE.Mesh[]>([]);
  const rayRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const mouseRef = useRef<{ x: number; y: number } | null>(null);

  const restart = useCallback(() => { setBoard(clone(START)); boardRef.current = clone(START); setSel(null); selRef.current = null; setOver(""); setMoves(0); }, []);

  /* build 3D scene once */
  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.Fog(0x070b14, 14, 30);

    const camera = new THREE.PerspectiveCamera(48, el.clientWidth / el.clientHeight, 0.1, 100);
    camera.position.set(0, 8.2, 8.6);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(6, 14, 8);
    scene.add(key);
    const rim = new THREE.PointLight(0x38bdf8, 2.2, 26);
    rim.position.set(-8, 6, -8);
    scene.add(rim);

    /* base table */
    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(8.4, 8.4, 0.55, 48),
      new THREE.MeshStandardMaterial({ color: 0x13294b, metalness: 0.4, roughness: 0.5 }),
    );
    table.position.y = -0.4;
    scene.add(table);

    /* squares + pieces */
    const sqSize = 1;
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xe7d3b3, roughness: 0.6 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x6d4a2f, roughness: 0.6 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55 });
    const selMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 });

    const squares: THREE.Mesh[] = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const sq = new THREE.Mesh(new THREE.BoxGeometry(sqSize, 0.14, sqSize), (r + c) % 2 === 0 ? lightMat : darkMat);
      sq.position.set((c - 3.5) * sqSize, 0, (r - 3.5) * sqSize);
      sq.userData = { r, c, kind: "square" };
      scene.add(sq); squares.push(sq); pickables.current.push(sq);
    }

    /* highlight markers */
    const marks: THREE.Mesh[] = [];
    for (let i = 0; i < 28; i++) {
      const mk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), hlMat);
      mk.visible = false;
      scene.add(mk); marks.push(mk);
    }
    const selMark = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 1), selMat);
    selMark.visible = false;
    scene.add(selMark);

    /* piece geometry factory */
    const pieceMats = {
      white: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.35, roughness: 0.25 }),
      black: new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.45, roughness: 0.3 }),
    };
    const makePiece = (p: string) => {
      const g = new THREE.Group();
      const t = p.toLowerCase();
      const white = isWhite(p);
      const mat = white ? pieceMats.white : pieceMats.black;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.18, 20), mat);
      g.add(base);
      if (t === "p") {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), mat);
        body.position.y = 0.28; g.add(body);
      } else if (t === "r") {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.44, 16), mat);
        body.position.y = 0.3; g.add(body);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16), mat);
        top.position.y = 0.55; g.add(top);
      } else if (t === "n") {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.34, 16), mat);
        body.position.y = 0.3; g.add(body);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.34), mat);
        head.position.set(0, 0.52, 0.06); g.add(head);
      } else if (t === "b") {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 16), mat);
        body.position.y = 0.38; g.add(body);
      } else if (t === "q") {
        const body = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.6, 20), mat);
        body.position.y = 0.44; g.add(body);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), mat);
        crown.position.y = 0.78; g.add(crown);
      } else if (t === "k") {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.5, 18), mat);
        body.position.y = 0.4; g.add(body);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.09), mat);
        cross.position.y = 0.82; g.add(cross);
      }
      g.position.y = 0.12;
      return g;
    };

    /* rebuild pieces when board changes */
    const pieceGroup = new THREE.Group();
    scene.add(pieceGroup);
    const syncPieces = () => {
      while (pieceGroup.children.length) pieceGroup.remove(pieceGroup.children[0]);
      const b = boardRef.current;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = b[r][c]; if (!p) continue;
        const g = makePiece(p);
        g.position.set((c - 3.5) * sqSize, 0.12, (r - 3.5) * sqSize);
        g.userData = { r, c, kind: "piece", glyph: GLYPH[p] || p };
        pieceGroup.add(g);
        pickables.current.push(g.children[0] as THREE.Mesh);
      }
    };
    syncPieces();

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener("resize", onResize);

    /* pick a square */
    const onPointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseRef.current = {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
      };
      rayRef.current.setFromCamera(new THREE.Vector2(mouseRef.current.x, mouseRef.current.y), camera);
      const hits = rayRef.current.intersectObjects(squares, false);
      if (hits[0] && hits[0].object.userData.kind === "square") {
        hoverRef.current = { r: hits[0].object.userData.r, c: hits[0].object.userData.c };
      }
      if (e.type === "pointerdown" && hoverRef.current) {
        const { r, c } = hoverRef.current;
        const b = boardRef.current;
        if (selRef.current) {
          const nb = legal(b, selRef.current[0], selRef.current[1], r, c);
          if (nb) {
            boardRef.current = nb;
            setBoard(nb); setSel(null); selRef.current = null;
            setMoves((m) => m + 1);
            syncPieces();
            const blackLeft = nb.flat().filter((x) => x && isBlack(x)).length;
            if (blackLeft === 0) { setOver("win"); void submitScore("chess", 100, true); }
            return;
          }
        }
        const p = b[r][c];
        if (p && isWhite(p)) { selRef.current = [r, c]; setSel([r, c]); }
        else { selRef.current = null; setSel(null); }
      }
    };
    renderer.domElement.addEventListener("pointermove", onPointer);
    renderer.domElement.addEventListener("pointerdown", onPointer);

    let raf = 0;
    const loop = () => {
      /* highlight legal moves + selection */
      const b = boardRef.current;
      const legalSet = selRef.current
        ? new Set(pseudo(b, selRef.current[0], selRef.current[1]).map(([r, c]) => r + "-" + c))
        : new Set<string>();
      let mi = 0;
      for (const sq of squares) {
        const key = sq.userData.r + "-" + sq.userData.c;
        if (selRef.current && sq.userData.r === selRef.current[0] && sq.userData.c === selRef.current[1]) { sq.material = selMat; }
        else if (legalSet.has(key) && mi < marks.length) { sq.material = hlMat; }
        else sq.material = (sq.userData.r + sq.userData.c) % 2 === 0 ? lightMat : darkMat;
        if (selRef.current && legalSet.has(key) && mi < marks.length) {
          marks[mi].position.set(sq.position.x, 0.1, sq.position.z);
          marks[mi].visible = true; mi++;
        }
      }
      for (let i = mi; i < marks.length; i++) marks[i].visible = false;
      selMark.visible = Boolean(selRef.current);
      if (selRef.current) selMark.position.set((selRef.current[1] - 3.5) * sqSize, 0.1, (selRef.current[0] - 3.5) * sqSize);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    /* cpu responds to board changes */
    let lastBoardSig = START.flat().join(",");
    const cpuInterval = setInterval(() => {
      const sig = boardRef.current.flat().join(",");
      if (sig === lastBoardSig) return;
      lastBoardSig = sig;
      setThinking(true);
      setTimeout(() => {
        const nb = cpuBest(boardRef.current);
        if (nb) { boardRef.current = nb; setBoard(nb); syncPieces(); }
        const whiteLeft = nb ? nb.flat().filter((x) => x && isWhite(x)).length : 16;
        if (nb && whiteLeft === 0) { setOver("lose"); void submitScore("chess", moves, false); }
        setThinking(false);
      }, 420);
    }, 500);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(cpuInterval);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointermove", onPointer);
      renderer.domElement.removeEventListener("pointerdown", onPointer);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <GameFrame
      title="Chess Master 3D"
      subtitle="True 3D chess board rendered in WebGL. Tap a white piece, then tap a green square. Full legal moves vs a minimax engine."
      playing={over === ""}
      onTogglePlay={() => {}}
      onRestart={restart}
      hud={<><Hud label="Your moves" value={moves} accent="#38bdf8" /><Hud label="Status" value={thinking ? "Engine thinking…" : over === "win" ? "You win!" : over === "lose" ? "Engine wins" : "Your turn"} /></>}
    >
      <div ref={mount} className="h-[440px] w-full sm:h-[520px]" />
      {over ? <ChallengeBanner game="chess" lastScore={moves * 4} /> : null}
    </GameFrame>
  );
}
