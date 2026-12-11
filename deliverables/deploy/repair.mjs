import fs from "node:fs";
import path from "node:path";

const R = "/tmp/orig";
const log = [];

/* ---- read token ---- */
const envText = fs.readFileSync("/tmp/ft-secrets.env", "utf8");
const TOKEN = (envText.match(/VERCEL_TOKEN=(.*)/) || [])[1]?.trim();
if (!TOKEN) { console.error("no token"); process.exit(2); }

/* ---- fetch pristine files from the original deployment ---- */
const tree = JSON.parse(fs.readFileSync("/tmp/tree.json", "utf8"));
const roots = Array.isArray(tree) ? tree : tree.files || [];
const files = [];
(function walk(ns, p) {
  for (const n of ns || []) {
    const q = p ? p + "/" + n.name : n.name;
    if (n.type === "directory") { if (p === "" && n.name === "out") continue; walk(n.children, q); }
    else files.push({ path: q, uid: n.uid || n.id });
  }
})(roots, "");

async function fetchPristine(rel) {
  const hit = files.find((f) => f.path === "src/" + rel || f.path === "src/src/" + rel || f.path.endsWith("/" + rel));
  if (!hit) return null;
  const r = await fetch("https://api.vercel.com/v7/deployments/dpl_JAcar5aDWwVdPUuPMVMfpsJXR8aj/files/" + hit.uid, {
    headers: { Authorization: "Bearer " + TOKEN },
  });
  if (!r.ok) return null;
  const j = await r.json();
  return Buffer.from(j.data || "", "base64").toString("utf8");
}

/* ---- 1) restore pristine AdminPanel, then add FlowyStudio without backticks ---- */
const admin = await fetchPristine("app/AdminPanel/page.tsx");
if (admin) {
  let s = admin;
  if (!s.includes('key: "flowy"')) {
    const a = '  { key: "bots", label: "Vanessa & Finetroubles (Bots & Push)", desc: "Engineer bots, auto-repair, escalations & force push", icon: Bot },';
    if (s.includes(a)) {
      s = s.replace(a, a + '\n  { key: "flowy", label: "Flowy Concierge (Voice AI)", desc: "Name, avatar, real recorded voice & welcome message", icon: Sparkles },');
      const r = '              {section === "bots" && <BotsAndPushStudio creds={creds} />}';
      if (s.includes(r)) {
        s = s.replace(r, r + '\n              {section === "flowy" && <FlowyStudio creds={creds} />}');
        s += "\n" + fs.readFileSync("/app/deliverables/deploy/FlowyStudio.tsx", "utf8") + "\n";
        if (!/useCallback/.test(s.split("\n")[2] || "")) {
          s = s.replace('import { useEffect, useRef, useState } from "react";', 'import { useEffect, useCallback, useRef, useState } from "react";');
        }
        if (!/\bMic,/.test(s)) {
          s = s.replace("  Megaphone, Settings as SettingsIcon, LogOut, Lock, MapPin, Activity, RefreshCw, Trash2,", "  Megaphone, Settings as SettingsIcon, LogOut, Lock, MapPin, Activity, RefreshCw, Trash2, Mic, Square,");
        }
        fs.writeFileSync(path.join(R, "src/app/AdminPanel/page.tsx"), s);
        log.push("admin studio (clean, no backticks)");
      } else log.push("admin render anchor shifted");
    } else log.push("admin sections anchor shifted");
  } else log.push("admin already ok");
} else log.push("admin pristine fetch failed");

/* ---- 2) restore pristine Donate (skip accordion there to stay safe) ---- */
const donate = await fetchPristine("app/Donate/page.tsx");
if (donate) {
  fs.writeFileSync(path.join(R, "src/app/Donate/page.tsx"), donate);
  log.push("donate restored pristine (accordion skipped)");
} else log.push("donate restore failed");

/* ---- 3) settings: message privacy (indentation-safe) ---- */
{
  const f = path.join(R, "src/app/Settings/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("message_privacy")) {
    // add to the setPrivacy loader (any indentation)
    s = s.replace(/(privacy_wall_view: p\.privacyWallView \|\| "everyone",)/, '$1\n        message_privacy: p.messagePrivacy || "everyone",');
    // add the UI row after the wall-visibility row (any indentation)
    s = s.replace(/(\["privacy_wall_view", "Wall visibility", "Who can read what's on your wall\."\],)/, '$1\n                  ["message_privacy", "Who can message me", "Members outside your friends list can only chat if this is Everyone."],');
    fs.writeFileSync(f, s);
    log.push("settings privacy");
  } else log.push("settings ok");
}

fs.writeFileSync(path.join(R, "patch-log.txt"), log.join(" | "));
console.log("REPAIR:", log.join(" | "));
