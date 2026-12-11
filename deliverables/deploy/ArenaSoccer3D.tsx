"use client";

/** Striker Champions 3D — Three.js football with dribbling, shooting and CPU keeper. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore } from "@/components/ArcadeKit";

const W = 64, H = 44;
const GOAL_W = 14, GOAL_H = 5;

export default function ArenaSoccer3D() {
  const mount = useRef<HTMLDivElement | null>(null);
  const keys = useRef<Record<string, boolean>>({});
  const playerRef = useRef({ x: 0, z: H / 2 - 6 });
  const ballRef = useRef({ x: 0, z: 0, vx: 0, vz: 0 });
  const cpuRef = useRef({ x: 0, z: -H / 2 + 5 });
  const [score, setScore] = useState(0);
  const [conceded, setConceded] = useState(0);
  const [clock, setClock] = useState(90);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);
  const overRef = useRef(false);

  const restart = useCallback(() => {
    playerRef.current = { x: 0, z: H / 2 - 6 };
    ballRef.current = { x: 0, z: 0, vx: 0, vz: 0 };
    cpuRef.current = { x: 0, z: -H / 2 + 5 };
    setScore(0); setConceded(0); setClock(90); setOver(false); setPlaying(true); overRef.current = false;
  }, []);

  /* keyboard */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => { keys.current[e.key] = true; };
    const ku = (e: KeyboardEvent) => { keys.current[e.key] = false; };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  /* clock */
  useEffect(() => {
    if (!playing || over) return;
    const t = setInterval(() => setClock((c) => { if (c <= 1) { setOver(true); setPlaying(false); overRef.current = true; void submitScore("fifasoccer", score, score > conceded); return 0; } return c - 1; }), 1000);
    return () => clearInterval(t);
  }, [playing, over, score, conceded]);

  /* three.js scene */
  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a2540);
    scene.fog = new THREE.Fog(0x0a2540, 40, 110);

    const camera = new THREE.PerspectiveCamera(58, el.clientWidth / el.clientHeight, 0.1, 200);
    camera.position.set(0, 16, 22);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x9ec5ff, 0x0a2540, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(-14, 26, 14);
    scene.add(sun);
    const spot = new THREE.SpotLight(0xffffff, 3, 90, Math.PI / 5, 0.4);
    spot.position.set(0, 30, 0);
    scene.add(spot);

    /* pitch */
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0x1a8a3f, roughness: 0.9 }));
    pitch.rotation.x = -Math.PI / 2;
    scene.add(pitch);
    /* stripes */
    for (let i = 0; i < 10; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(W, H / 10), new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x1a8a3f : 0x1b9445, roughness: 0.9 }));
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(0, 0.01, -H / 2 + (H / 10) * (i + 0.5));
      scene.add(stripe);
    }
    /* lines */
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mkLine = (w: number, h: number, x: number, z: number) => {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lineMat);
      l.rotation.x = -Math.PI / 2; l.position.set(x, 0.03, z);
      scene.add(l);
    };
    mkLine(W, 0.3, 0, 0);
    mkLine(0.3, H, -W / 2, 0);
    mkLine(0.3, H, W / 2, 0);
    mkLine(W, 0.3, 0, -H / 2 + 0.2);
    mkLine(W, 0.3, 0, H / 2 - 0.2);
    mkLine(GOAL_W, 0.3, 0, -H / 2 + 10);
    const centre = new THREE.Mesh(new THREE.RingGeometry(5.6, 6, 48), lineMat);
    centre.rotation.x = -Math.PI / 2; centre.position.y = 0.03;
    scene.add(centre);

    /* goals */
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const mkGoal = (z: number) => {
      for (const x of [-GOAL_W / 2, GOAL_W / 2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, GOAL_H, 12), postMat);
        p.position.set(x, GOAL_H / 2, z);
        scene.add(p);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, GOAL_W, 12), postMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, GOAL_H, z);
      scene.add(bar);
      const net = new THREE.Mesh(
        new THREE.PlaneGeometry(GOAL_W, GOAL_H),
        new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.3 }),
      );
      net.position.set(0, GOAL_H / 2, z + (z > 0 ? 1.2 : -1.2));
      scene.add(net);
    };
    mkGoal(-H / 2 + 0.3);
    mkGoal(H / 2 - 0.3);

    /* crowd stands */
    const standMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    for (const z of [-H / 2 - 10, H / 2 + 10]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(W + 40, 8, 14), standMat);
      st.position.set(0, 5, z);
      scene.add(st);
    }

    /* ball */
    const ballGeo = new THREE.SphereGeometry(0.8, 24, 18);
    const ballMesh = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    scene.add(ballMesh);

    /* player */
    const mkPlayer = (colour: number) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.5, 8, 14), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.5 }));
      body.position.y = 1.7;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.6 }));
      head.position.y = 2.9;
      g.add(head);
      return g;
    };
    const meMesh = mkPlayer(0x2563eb);
    const cpuMesh = mkPlayer(0xdc2626);
    scene.add(meMesh, cpuMesh);

    let raf = 0;
    const lastT = { v: performance.now() };

    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT.v) / 1000);
      lastT.v = now;
      const m = playerRef.current, b = ballRef.current, c = cpuRef.current;

      /* player movement */
      const sp = 14;
      if (keys.current["ArrowLeft"] || keys.current["a"]) m.x -= sp * dt;
      if (keys.current["ArrowRight"] || keys.current["d"]) m.x += sp * dt;
      if (keys.current["ArrowUp"] || keys.current["w"]) m.z -= sp * dt;
      if (keys.current["ArrowDown"] || keys.current["s"]) m.z += sp * dt;
      m.x = Math.max(-W / 2 + 2, Math.min(W / 2 - 2, m.x));
      m.z = Math.max(-H / 2 + 2, Math.min(H / 2 - 2, m.z));

      /* ball physics */
      b.x += b.vx; b.z += b.vz;
      b.vx *= 0.965; b.vz *= 0.965;
      if (Math.abs(b.vx) < 0.04) b.vx = 0;
      if (Math.abs(b.vz) < 0.04) b.vz = 0;
      if (b.x < -W / 2 + 1 || b.x > W / 2 - 1) { b.vx *= -0.8; b.x = Math.max(-W / 2 + 1, Math.min(W / 2 - 1, b.x)); }
      if (b.z < -H / 2 + 1 || b.z > H / 2 - 1) { b.vz *= -0.8; b.z = Math.max(-H / 2 + 1, Math.min(H / 2 - 1, b.z)); }

      /* dribble */
      const dm = Math.hypot(b.x - m.x, b.z - m.z);
      if (dm < 2.6) {
        const dx = b.x - m.x, dz = b.z - m.z;
        const d = Math.hypot(dx, dz) || 1;
        b.vx = (dx / d) * 7; b.vz = (dz / d) * 7;
        if (keys.current[" "]) { b.vx = (dx / d) * 22; b.vz = (dz / d) * 22; }
      }

      /* CPU keeper */
      if (b.z < 0 && Math.abs(b.x - c.x) > 2) c.x += Math.sign(b.x - c.x) * 7 * dt;
      c.x = Math.max(-GOAL_W / 2 - 2, Math.min(GOAL_W / 2 + 2, c.x));
      c.z = -H / 2 + 5;
      const dc = Math.hypot(b.x - c.x, b.z - c.z);
      if (dc < 2.8) { b.vx = (b.x - c.x) * 0.6; b.vz = Math.abs((b.z - c.z) * 0.6); }

      /* goals */
      if (b.z < -H / 2 + 1.4 && Math.abs(b.x) < GOAL_W / 2 && b.y < GOAL_H) {
        setScore((v) => v + 1);
        b.x = 0; b.z = 0; b.vx = 0; b.vz = 0;
      }
      if (b.z > H / 2 - 1.4 && Math.abs(b.x) < GOAL_W / 2) {
        setConceded((v) => v + 1);
        b.x = 0; b.z = 0; b.vx = 0; b.vz = 0;
      }

      /* render */
      ballMesh.position.set(b.x, 0.8, b.z);
      ballMesh.rotation.x += b.vz * 0.08; ballMesh.rotation.z -= b.vx * 0.08;
      meMesh.position.set(m.x, 0, m.z);
      cpuMesh.position.set(c.x, 0, c.z);
      camera.position.set(m.x * 0.35, 16, m.z * 0.35 + 20);
      camera.lookAt(m.x * 0.5, 0, m.z * 0.5);

      renderer.render(scene, camera);
      if (!overRef.current) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, []);

  /* touch */
  const keys = keysProxy();
  const tap = (k: string) => { keys.current[k] = true; setTimeout(() => { keys.current[k] = false; }, 130); };
  function keysProxy() { return keys; }

  return (
    <GameFrame
      title="Striker Champions 3D"
      subtitle="True 3D football — dribble past the CPU keeper and shoot (Space) into the goal before the 90-second clock ends."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Your goals" value={score} accent="#22c55e" /><Hud label="Conceded" value={conceded} accent="#f87171" /><Hud label="Clock" value={clock + "s"} accent="#fbbf24" /><Hud label="Ball" value={ballRef.current ? "live" : "—"} /></>}
    >
      <div ref={mount} className="h-[400px] w-full sm:h-[480px]" />
      <div className="bg-slate-900 p-3">
        <TouchControls onLeft={() => tap("ArrowLeft")} onRight={() => tap("ArrowRight")} onUp={() => tap("ArrowUp")} onDown={() => tap("ArrowDown")} onAction={() => tap(" ")} actionLabel="Shoot" />
      </div>
      {over ? (
        <div className="bg-slate-900 p-4">
          <p className={"rounded-xl p-3 text-center text-[14px] font-extrabold text-white " + (score > conceded ? "bg-emerald-500" : "bg-rose-500")}>
            Full time — {score} : {conceded} {score > conceded ? "🏆 You win!" : "The keeper had your number."}
          </p>
          <ChallengeBanner game="fifasoccer" lastScore={score} />
        </div>
      ) : null}
    </GameFrame>
  );
}
