import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

function normaliseLucide(f) {
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
  if (!m) return;
  const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
  const uniq = [...new Set(names)];
  if (uniq.length === names.length) return;
  s = s.replace(m[0], "import {\n  " + uniq.join(",\n  ") + ",\n} from \"lucide-react\";");
  fs.writeFileSync(f, s);
  log.push("lucide:" + f.split("/").pop());
}

/* 1) AdminPanel */
{
  const f = R + "/src/app/AdminPanel/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const bad = '          <div className="flex items-end gap-2">\n            {!recording ? (\n\n            ) : (\n\n            )}\n          </div>';
  if (s.includes(bad)) {
    const good = [
      '          <div className="flex items-end gap-2">',
      '            <label className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-[12.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">',
      '              <Upload className="h-4 w-4" /> Upload a voice clip',
      '              <input type="file" accept="audio/*" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; try { const { compressBeforeUpload } = await import("@/lib/compress"); const { file: toSend } = await compressBeforeUpload(file); const fd = new FormData(); fd.append("file", toSend); notify.info("Uploading voice clip…"); const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json()); if (!up.url) throw new Error(up.error || "Upload failed"); const next: VoiceClip = { id: "clip-" + Date.now(), label: clipLabel || "Clip", url: up.url, keywords: (clipLabel || "clip").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean) }; await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips: [...clips, next], enabled: voiceEnabled }) }); setClips((c) => [...c, next]); notify.success("Voice clip uploaded — Flowy can now speak with it!"); } catch (err) { notify.error((err as Error).message); } }} />',
      '            </label>',
      '          </div>',
    ].join("\n");
    s = s.replace(bad, good);
    log.push("admin upload btn");
  }
  const m = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
  if (m) {
    const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    if (!names.includes("Upload")) { names.push("Upload"); s = s.replace(m[0], "import {\n  " + [...new Set(names)].join(",\n  ") + ",\n} from \"lucide-react\";"); }
  }
  fs.writeFileSync(f, s);
}

/* 2) ProductDetail lucide */
normaliseLucide(R + "/src/app/ProductDetail/page.tsx");

/* 3) Profile dup closing + lucide */
{
  const f = R + "/src/app/Profile/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const lines = s.split("\n");
  for (let k = 0; k < lines.length; k++) {
    if (
      lines[k].trim() === "})()}" &&
      lines[k + 1] && lines[k + 1].trim() === "</div>" &&
      lines[k + 2] && lines[k + 2].trim() === ")}" &&
      lines[k + 3] && lines[k + 3].trim() === "</div>" &&
      lines[k + 4] && lines[k + 4].trim() === ")}"
    ) {
      lines.splice(k + 3, 2);
      fs.writeFileSync(f, lines.join("\n"));
      log.push("profile dup closing");
      break;
    }
  }
  normaliseLucide(f);
}

/* 4) NewsFeed stats state */
{
  const f = R + "/src/app/NewsFeed/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("const [stats, setStats]")) {
    const anchor = [
      "  return (",
      "    <div",
      '      className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/90 p-2 backdrop-blur-md sm:p-6"',
    ].join("\n");
    if (s.includes(anchor)) {
      const block = [
        "  const [stats, setStats] = useState<{",
        "    viewers: { id: number; fullName: string; avatarUrl: string; isVerified: boolean }[];",
        "    reactions: { emoji: string; count: number }[];",
        "    comments: { authorName: string; authorAvatar: string; content: string; at: string }[];",
        "    viewsCount: number;",
        "  } | null>(null);",
        "  const [statsOpen, setStatsOpen] = useState(false);",
        '  const [reply, setReply] = useState("");',
        "",
        "  const loadStats = () => {",
        '    api<{ viewers: { id: number; fullName: string; avatarUrl: string; isVerified: boolean }[]; reactions: { emoji: string; count: number }[]; comments: { authorName: string; authorAvatar: string; content: string; at: string }[]; viewsCount: number }>("/api/feed?action=story_stats_get&id=" + story.id)',
        "      .then((d) => setStats(d))",
        "      .catch(() => setStats(null));",
        "  };",
        "",
        "  const sendReply = () => {",
        "    const text = reply.trim();",
        "    if (!text) return;",
        '    api<{ comments: { authorName: string; authorAvatar: string; content: string; at: string }[] }>("/api/feed?action=story_comment", {',
        '      method: "POST",',
        "      body: JSON.stringify({ id: story.id, content: text }),",
        "    })",
        "      .then((d) => { setReply(\"\"); setStats((prev) => (prev ? { ...prev, comments: d.comments } : prev)); notify.success(\"Reply sent\"); })",
        "      .catch((err) => notify.error((err as Error).message));",
        "  };",
        "",
      ].join("\n");
      s = s.replace(anchor, block + anchor);
      log.push("newsfeed stats state");
    }
  }
  normaliseLucide(f);
  fs.writeFileSync(f, s);
}

/* 5) market route imports */
{
  const f = R + "/src/app/api/market/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/import \{([\s\S]*?)\} from "@\/db\/schema";/);
  if (m && !m[1].includes("appSettings")) {
    const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    if (!names.includes("appSettings")) names.push("appSettings");
    s = s.replace(m[0], "import {\n  " + names.join(",\n  ") + ",\n} from \"@/db/schema\";");
    log.push("market appSettings");
  }
  const d = s.match(/import \{([\s\S]*?)\} from "drizzle-orm";/);
  if (d) {
    const names = d[1].split(",").map((x) => x.trim()).filter(Boolean);
    let ch = false;
    for (const n of ["like", "inArray"]) { if (!names.includes(n)) { names.push(n); ch = true; } }
    if (ch) { s = s.replace(d[0], "import { " + [...new Set(names)].join(", ") + " } from \"drizzle-orm\";"); }
  }
  fs.writeFileSync(f, s);
}

/* 6) admin route imports */
{
  const f = R + "/src/app/api/admin/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const d = s.match(/import \{([\s\S]*?)\} from "drizzle-orm";/);
  if (d) {
    const names = d[1].split(",").map((x) => x.trim()).filter(Boolean);
    let ch = false;
    for (const n of ["inArray", "like"]) { if (!names.includes(n)) { names.push(n); ch = true; } }
    if (ch) { s = s.replace(d[0], "import { " + [...new Set(names)].join(", ") + " } from \"drizzle-orm\";"); }
  }
  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(/(import \{[^}]*\} from "@\/db\/schema";)/, (m2) => (m2.includes("appSettings") ? m2 : m2.replace("}", ", appSettings }")));
  }
  fs.writeFileSync(f, s);
  log.push("admin imports");
}

/* 7) social route imports + dup */
{
  const f = R + "/src/app/api/social/route.ts";
  let s = fs.readFileSync(f, "utf8");
  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(/(import \{[^}]*\} from "@\/db\/schema";)/, (m2) => (m2.includes("appSettings") ? m2 : m2.replace("}", ", appSettings }")));
  }
  s = s.replace(/      mediaUrls: mediaList,\n      mediaUrls: body\.media_urls \|\| \[\], isBirthdayWish/, "      mediaUrls: mediaList, isBirthdayWish");
  fs.writeFileSync(f, s);
  log.push("social imports");
}

/* 8) feed route appSettings */
{
  const f = R + "/src/app/api/feed/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/import \{([\s\S]*?)\} from "@\/db\/schema";/);
  if (m && !m[1].includes("appSettings")) {
    const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    if (!names.includes("appSettings")) names.push("appSettings");
    s = s.replace(m[0], "import {\n  " + names.join(",\n  ") + ",\n} from \"@/db/schema\";");
    fs.writeFileSync(f, s);
    log.push("feed appSettings");
  }
}

/* 9) FlowyWidget voice settings */
{
  const f = R + "/src/components/flowy/FlowyWidget.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("botSpeed")) {
    s = s.replace(
      '  const [botVoiceId, setBotVoiceId] = useState("");',
      '  const [botVoiceId, setBotVoiceId] = useState("");\n  const [botSpeed, setBotSpeed] = useState(1);\n  const [botPitch, setBotPitch] = useState(1.1);',
    );
    s = s.replace(
      '        if (p?.voiceId) setBotVoiceId(p.voiceId);',
      '        if (p?.voiceId) setBotVoiceId(p.voiceId);\n        setBotSpeed(Number(p?.speed) || 1);\n        setBotPitch(Number(p?.pitch) || 1.1);',
    );
    log.push("flowy voice state");
  }
  if (!s.includes("u.rate = botSpeed")) {
    const m = s.match(/  const speakWithDevice = \(text: string\) => \{[\s\S]*?\n  \};/);
    if (m) {
      const rep = [
        "  const speakWithDevice = (text: string) => {",
        "    if (typeof window === \"undefined\" || !(\"speechSynthesis\" in window)) return;",
        "    try {",
        "      window.speechSynthesis.cancel();",
        "      const u = new SpeechSynthesisUtterance(text.replace(/[•·]/g, \", \"));",
        "      u.rate = botSpeed || 1;",
        "      u.pitch = botPitch || 1.1;",
        "      u.lang = SR_LANG[lang] || \"en-US\";",
        "      const voices = window.speechSynthesis.getVoices?.() || [];",
        '      const wanted = (botVoiceId || "").toLowerCase();',
        "      const match = voices.find((v) => v.name.toLowerCase() === wanted)",
        "        || voices.find((v) => wanted.length > 3 && v.name.toLowerCase().includes(wanted))",
        "        || voices.find((v) => v.lang?.toLowerCase().startsWith((SR_LANG[lang] || \"en\").slice(0, 2)));",
        "      if (match) u.voice = match;",
        "      window.speechSynthesis.speak(u);",
        "    } catch {",
        "      /* speech optional */",
        "    }",
        "  };",
      ].join("\n");
      s = s.replace(m[0], rep);
      log.push("flowy device voice");
    }
  }
  s = s.replace(
    "type BotPersona = { name?: string; avatarUrl?: string; voiceId?: string };",
    "type BotPersona = { name?: string; avatarUrl?: string; voiceId?: string; speed?: number; pitch?: number };",
  );
  fs.writeFileSync(f, s);
  log.push("flowy widget");
}

console.log("REPAIR ALL:", log.join(" | "));
