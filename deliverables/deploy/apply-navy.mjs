import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* 1) PRESENCE FIX */
{
  const f = R + "/src/app/api/chat/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(
      'import { conversations, messages, users, notifications, connections, profiles } from "@/db/schema";',
      'import { conversations, messages, users, notifications, connections, profiles, appSettings } from "@/db/schema";',
    );
    l.push("appSettings import");
  }

  s = s.replace(
    'export async function POST(req: NextRequest) {\n  const action = req.nextUrl.searchParams.get("action") || "send";\n  const body = await req.json().catch(() => ({}));',
    'export async function POST(req: NextRequest) {\n  const body = await req.json().catch(() => ({}));\n  const action =\n    req.nextUrl.searchParams.get("action") ||\n    String((body as Record<string, unknown>).action || "") ||\n    "send";',
  );
  l.push("POST action fallback");

  const gOld = s.match(/  if \(action === "presence_get"\) \{[\s\S]*?\n  \}/);
  if (gOld) s = s.replace(gOld[0], "");
  const gAnc = '  if (action === "online") {';
  if (!s.includes(gAnc)) { console.log("skip online"); }
  s = s.replace(
    gAnc,
    '  if (action === "presence_get") {\n    try {\n      const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "presence:" + me.id)).limit(1);\n      const value = (row?.value as { status?: string } | undefined)?.status;\n      const allowed = ["available", "busy", "away", "invisible"];\n      return NextResponse.json({ ok: true, status: allowed.includes(value || "") ? value : "available" });\n    } catch (err) {\n      return NextResponse.json({ ok: true, status: "available" });\n    }\n  }\n\n' + gAnc,
  );
  l.push("presence_get");

  const sOld = s.match(/  if \(action === "presence_set"\) \{[\s\S]*?\n  \}/);
  if (sOld) s = s.replace(sOld[0], "");
  const pAnc = '  if (action === "clear") {';
  if (!s.includes(pAnc)) { console.log("skip clear"); }
  s = s.replace(
    pAnc,
    '  if (action === "presence_set") {\n    try {\n      const status = String((body as Record<string, unknown>).status || "available");\n      const allowed = ["available", "busy", "away", "invisible"];\n      if (!allowed.includes(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });\n      const key = "presence:" + me.id;\n      const existing = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);\n      if (existing.length) {\n        await db.update(appSettings).set({ value: { status }, updatedAt: new Date() }).where(eq(appSettings.key, key));\n      } else {\n        await db.insert(appSettings).values({ key, value: { status } });\n      }\n      return NextResponse.json({ ok: true, status });\n    } catch (err) {\n      return NextResponse.json({ error: (err as Error).message || "Could not save status" }, { status: 200 });\n    }\n  }\n\n' + pAnc,
  );
  l.push("presence_set");

  fs.writeFileSync(f, s);
  log.push("presence(" + l.join(",") + ")");
}

/* PresenceBar: query-string action */
{
  const f = R + "/src/components/PresenceBar.tsx";
  let s = fs.readFileSync(f, "utf8");
  s = s.replace(
    '      await api("/api/chat", {\n        method: "POST",\n        body: JSON.stringify({ action: "presence_set", status: next }),\n      });',
    '      await api("/api/chat?action=presence_set", {\n        method: "POST",\n        body: JSON.stringify({ action: "presence_set", status: next }),\n      });',
  );
  s = s.replace('    fetch("/api/chat?action=presence_get")', '    fetch("/api/chat?action=presence_get", { cache: "no-store" })');
  fs.writeFileSync(f, s);
  log.push("PresenceBar fixed");
}

/* 2) TWO NAVY THEMES */
{
  const f = R + "/src/lib/themes.ts";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('"navy_float"')) {
    s = s.replace('  | "royal_plum";', '  | "royal_plum"\n  | "navy_float"\n  | "navy_static";');
    const tail = "  },\n];";
    const idx = s.lastIndexOf(tail);
    if (idx < 0) { console.error("MISS themes tail"); process.exit(4); }
    const add = [
      "  },",
      '  { key: "navy_float", name: "Navy Blue Header (Floating)", description: "Deep navy floating header with rounded edges and a soft shadow — it hovers above the page.", bg: "#f4f7fb", canvasGradient: "linear-gradient(180deg, #f5f8fc 0%, #ffffff 55%, #eef3fb 100%)", card: "#ffffff", border: "#dbe4f0", ink: "#0f2447", muted: "#52627c", brand: "#13294b", brandHover: "#0b1c36", brandText: "#ffffff", tint: "#eaf1fa", accent: "#f472b6", donateGradient: "linear-gradient(135deg, #eef3fb 0%, #e2e8f0 55%, #fdf2f8 100%)", donateText: "#0f2447", donateBadgeBg: "#13294b", donateBadgeText: "#ffffff", donateBorder: "#13294b" },',
      '  { key: "navy_static", name: "Navy Blue Header (No Float)", description: "Solid deep navy header fixed flat across the top edge — no floating, no gaps.", bg: "#f4f7fb", canvasGradient: "linear-gradient(180deg, #f5f8fc 0%, #ffffff 55%, #eef3fb 100%)", card: "#ffffff", border: "#dbe4f0", ink: "#0f2447", muted: "#52627c", brand: "#13294b", brandHover: "#0b1c36", brandText: "#ffffff", tint: "#eaf1fa", accent: "#f472b6", donateGradient: "linear-gradient(135deg, #eef3fb 0%, #e2e8f0 55%, #fdf2f8 100%)", donateText: "#0f2447", donateBadgeBg: "#13294b", donateBadgeText: "#ffffff", donateBorder: "#13294b" },',
      "];",
    ].join("\n");
    s = s.slice(0, idx) + add + s.slice(idx + tail.length);
    log.push("two navy themes");
  } else log.push("themes ok");
  fs.writeFileSync(f, s);
}

/* ThemeSync: expose theme key */
{
  const f = R + "/src/lib/providers.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("dataset.themeKey")) {
    if (s.includes('root.setProperty("--ft-border", t.border);')) {
      s = s.replace(
        'root.setProperty("--ft-border", t.border);',
        'root.setProperty("--ft-border", t.border);\n    document.documentElement.dataset.themeKey = t.key || "";',
      );
      log.push("theme key attr");
    } else if (s.includes("onTheme(t);")) {
      s = s.replace("onTheme(t);", 'onTheme(t);\n    document.documentElement.dataset.themeKey = t.key || "";');
      log.push("theme key attr (alt)");
    } else log.push("theme key anchor shifted");
    fs.writeFileSync(f, s);
  } else log.push("theme key ok");
}

/* 3) NAVY HEADER CSS */
{
  const f = R + "/src/app/globals.css";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("Navy header themes")) {
    const L = [];
    L.push("");
    L.push("/* ============ Navy header themes ============ */");
    L.push('[data-theme-key="navy_float"] header.sticky,');
    L.push('[data-theme-key="navy_static"] header.sticky {');
    L.push("  background: #13294b !important;");
    L.push("  background-image: none !important;");
    L.push("  border-color: #0b1c36 !important;");
    L.push("  color: #ffffff;");
    L.push("}");
    L.push("");
    L.push("/* Floating navy header */");
    L.push('[data-theme-key="navy_float"] header.sticky {');
    L.push("  margin: 10px 10px 0;");
    L.push("  width: calc(100% - 20px);");
    L.push("  border-radius: 22px;");
    L.push("  border: 1px solid rgba(255,255,255,0.14) !important;");
    L.push("  box-shadow: 0 16px 34px -16px rgba(19, 41, 75, 0.85);");
    L.push("}");
    L.push("");
    L.push("/* No-float navy header */");
    L.push('[data-theme-key="navy_static"] header.sticky {');
    L.push("  margin: 0 !important;");
    L.push("  width: 100% !important;");
    L.push("  border-radius: 0 !important;");
    L.push("  border-left: none !important;");
    L.push("  border-right: none !important;");
    L.push("  border-top: none !important;");
    L.push("}");
    L.push("");
    L.push("/* Header controls readable on navy */");
    L.push('[data-theme-key="navy_float"] header.sticky button,');
    L.push('[data-theme-key="navy_float"] header.sticky a,');
    L.push('[data-theme-key="navy_float"] header.sticky label,');
    L.push('[data-theme-key="navy_static"] header.sticky button,');
    L.push('[data-theme-key="navy_static"] header.sticky a,');
    L.push('[data-theme-key="navy_static"] header.sticky label {');
    L.push("  background-color: rgba(255,255,255,0.14) !important;");
    L.push("  color: #ffffff !important;");
    L.push("  border-color: rgba(255,255,255,0.30) !important;");
    L.push("}");
    L.push("");
    L.push('[data-theme-key="navy_float"] header.sticky select,');
    L.push('[data-theme-key="navy_static"] header.sticky select {');
    L.push("  background-color: rgba(255,255,255,0.14) !important;");
    L.push("  color: #ffffff !important;");
    L.push("}");
    L.push("");
    L.push('[data-theme-key="navy_float"] header.sticky input,');
    L.push('[data-theme-key="navy_static"] header.sticky input {');
    L.push("  background-color: rgba(255,255,255,0.92) !important;");
    L.push("  color: #0f2447 !important;");
    L.push("  border-color: rgba(255,255,255,0.5) !important;");
    L.push("}");
    L.push("");
    L.push('[data-theme-key="navy_float"] header.sticky input::placeholder,');
    L.push('[data-theme-key="navy_static"] header.sticky input::placeholder {');
    L.push("  color: #52627c !important;");
    L.push("}");
    L.push("");
    L.push('[data-theme-key="navy_float"] nav.fixed,');
    L.push('[data-theme-key="navy_static"] nav.fixed {');
    L.push("  border-top: 2px solid #13294b;");
    L.push("}");
    L.push("");
    s += L.join("\n");
    fs.writeFileSync(f, s);
    log.push("navy css");
  } else log.push("css ok");
}

console.log("NAVY + PRESENCE PATCHED:", log.join(" | "));
