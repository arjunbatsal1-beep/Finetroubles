"use client";

/** Nitro Highway 3D — true 3D endless racer built with Three.js + WebGL. */

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GameFrame, Hud, TouchControls, ChallengeBanner, submitScore } from "@/components/ArcadeKit";

export default function ArenaRace3D() {
  const mount = useRef<HTMLDivElement | null>(null);
  const [score, setScore] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [nitroPct, setNitroPct] = useState(100);
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false);
  const [last, setLast] = useState(0);
  const keys = useRef<Record<string, boolean>>({});
  const boost = useRef(false);
  const laneRef = useRef(1);
  const nitroRef = useRef(100);
  const scoreRef = useRef(0);
  const overRef = useRef(false);

  const restart = useCallback(() => {
    setScore(0); setSpeedKmh(0); setNitroPct(100); setPlaying(true); setOver(false);
    nitroRef.current = 100; scoreRef.current = 0; overRef.current = false; laneRef.current = 1;
  }, []);

  /* keyboard */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      keys.current[e.key] = true;
      if (e.key === "ArrowLeft" || e.key === "a") laneRef.current = Math.max(0, laneRef.current - 1);
      if (e.key === "ArrowRight" || e.key === "d") laneRef.current = Math.min(3, laneRef.current + 1);
      if (e.key === "Shift") boost.current = true;
    };
    const ku = (e: KeyboardEvent) => { keys.current[e.key] = false; if (e.key === "Shift") boost.current = false; };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  /* three.js scene */
  useEffect(() => {
    const el = mount.current;
    if (!el) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1220);
    scene.fog = new THREE.Fog(0x0a1220, 40, 190);

    const camera = new THREE.PerspectiveCamera(72, el.clientWidth / el.clientHeight, 0.1, 400);
    camera.position.set(0, 4.2, 7);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    /* lights */
    scene.add(new THREE.HemisphereLight(0x9ec5ff, 0x1a2233, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-12, 22, 8);
    scene.add(sun);
    const tailLight = new THREE.PointLight(0x38bdf8, 3, 26);
    tailLight.position.set(0, 2, 4);
    scene.add(tailLight);

    /* road */
    const roadGeo = new THREE.PlaneGeometry(16, 400);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1f2530, roughness: 0.85 });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -180);
    scene.add(road);

    /* lane markings */
    const marks: THREE.Mesh[] = [];
    const markGeo = new THREE.PlaneGeometry(0.28, 5);
    const markMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < 40; i++) {
      for (let l = -1; l <= 1; l++) {
        const mk = new THREE.Mesh(markGeo, markMat);
        mk.rotation.x = -Math.PI / 2;
        mk.position.set(l * 4, 0.02, -i * 10);
        scene.add(mk); marks.push(mk);
      }
    }

    /* barriers */
    const barMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
    for (const side of [-8.6, 8.6]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 400), barMat);
      bar.position.set(side, 0.7, -180);
      scene.add(bar);
    }

    /* player car */
    const car = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.6, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.62, 4.4), bodyMat);
    body.position.y = 0.55;
    car.add(body);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.5, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.3, roughness: 0.15 }),
    );
    cabin.position.set(0, 1.05, -0.15);
    car.add(cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
    const wheels: THREE.Mesh[] = [];
    for (const [wx, wz] of [[-0.95, 1.45], [0.95, 1.45], [-0.95, -1.45], [0.95, -1.45]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.42, wz);
      car.add(w); wheels.push(w);
    }
    scene.add(car);

    /* traffic */
    const traffic: THREE.Group[] = [];
    const trafficColours = [0xef4444, 0xa855f7, 0xf59e0b, 0x14b8a6, 0xec4899];
    const spawnTraffic = () => {
      const g = new THREE.Group();
      const col = trafficColours[Math.floor(Math.random() * trafficColours.length)];
      const b = new THREE.Mesh(new THREE.BoxGeometry(2, 0.62, 4.4), new THREE.MeshStandardMaterial({ color: col, metalness: 0.5, roughness: 0.35 }));
      b.position.y = 0.55;
      g.add(b);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.1), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      cab.position.set(0, 1.05, -0.15);
      g.add(cab);
      const lane = Math.floor(Math.random() * 4);
      g.position.set((lane - 1.5) * 4, 0, -190 - Math.random() * 40);
      g.userData.lane = lane;
      scene.add(g);
      traffic.push(g);
    };
    for (let i = 0; i < 9; i++) spawnTraffic();

    /* state */
    let carX = 0;
    let raf = 0;
    let lastT = performance.now();

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener("resize", onResize);

    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const isBoost = boost.current && nitroRef.current > 0;
      if (isBoost) nitroRef.current = Math.max(0, nitroRef.current - 0.9);
      const spd = (16 + scoreRef.current * 0.004) * (isBoost ? 1.9 : 1);
      scoreRef.current += Math.round(spd * dt * 2.4);

      /* smooth lane change */
      const targetX = (laneRef.current - 1.5) * 4;
      carX += (targetX - carX) * Math.min(1, dt * 8);
      car.position.x = carX;
      car.position.z = 0;

      /* wheels spin */
      for (const w of wheels) w.rotation.x += spd * dt * 3;

      /* camera follows */
      camera.position.x += (carX * 0.42 - camera.position.x) * Math.min(1, dt * 5);
      camera.lookAt(carX * 0.35, 1.2, -22);

      /* move road + marks toward camera */
      for (const mk of marks) { mk.position.z += spd * dt; if (mk.position.z > 12) mk.position.z -= 400; }

      /* traffic */
      for (let i = traffic.length - 1; i >= 0; i--) {
        const t = traffic[i];
        t.position.z += spd * dt * 0.72;
        if (t.position.z > 10) { scene.remove(t); traffic.splice(i, 1); spawnTraffic(); continue; }
        /* collision */
        if (Math.abs(t.position.x - carX) < 2.1 && Math.abs(t.position.z - car.position.z) < 3.4) {
          overRef.current = true;
          setOver(true); setPlaying(false);
          void submitScore("carrace", scoreRef.current, false);
          break;
        }
      }

      if (Math.floor(now / 100) % 2 === 0) {
        setScore(scoreRef.current);
        setSpeedKmh(Math.round(spd * 7.2));
        setNitroPct(Math.round(nitroRef.current));
      }

      renderer.render(scene, camera);
      if (!overRef.current) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [playing, over]);

  /* lane touch controls */
  const tap = (dir: -1 | 1) => { laneRef.current = Math.max(0, Math.min(3, laneRef.current + dir)); };
  const nitroTap = () => { boost.current = true; setTimeout(() => { boost.current = false; }, 900); };

  return (
    <GameFrame
      title="Nitro Highway 3D"
      subtitle="True 3D endless racer — WebGL rendered. Change lanes (◀ ▶ or arrow keys), avoid traffic, hit Shift / NITRO for boost. Reach 4,000 distance for the record."
      playing={playing}
      onTogglePlay={() => setPlaying((p) => !p)}
      onRestart={restart}
      hud={<><Hud label="Distance" value={score} accent="#38bdf8" /><Hud label="Speed" value={speedKmh + " km/h"} accent="#fbbf24" /><Hud label="Nitro" value={Math.round(nitroPct) + "%"} accent="#a855f7" /><Hud label="Lane" value={(laneRef.current + 1) + "/4"} /></>}
    >
      <div ref={mount} className="h-[420px] w-full sm:h-[480px]" />
      <div className="bg-slate-900 p-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => tap(-1)} className="h-14 flex-1 rounded-xl border border-white/15 bg-white/10 text-white active:scale-95">◀ Lane</button>
          <button type="button" onClick={nitroTap} className="h-14 flex-1 rounded-xl bg-amber-500 text-[13px] font-extrabold text-white active:scale-95">⚡ NITRO</button>
          <button type="button" onClick={() => tap(1)} className="h-14 flex-1 rounded-xl border border-white/15 bg-white/10 text-white active:scale-95">Lane ▶</button>
        </div>
        <TouchControls onLeft={() => tap(-1)} onRight={() => tap(1)} onAction={nitroTap} actionLabel="NITRO" />
      </div>
      {over ? (
        <div className="bg-slate-900 p-4">
          <p className="rounded-xl bg-rose-500 p-3 text-center text-[14px] font-extrabold text-white">💥 Crash! Distance: {score}</p>
          <ChallengeBanner game="carrace" lastScore={score} />
        </div>
      ) : null}
    </GameFrame>
  );
}
