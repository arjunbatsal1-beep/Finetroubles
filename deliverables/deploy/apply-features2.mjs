import fs from "node:fs";
import path from "node:path";

const R = "/tmp/orig";
const SRC = "/app/deliverables/deploy";
const log = [];
const must = (c, m) => { if (!c) { console.error("MISS:", m); process.exit(2); } };

const DETAIL_HELPERS = [
  "",
  "function ProductStockBadge({ stock }: { stock?: { inStock?: boolean; count?: number; unlimited?: boolean } }) {",
  "  if (!stock) return null;",
  "  if (stock.unlimited || (stock.inStock && !stock.count)) {",
    '    return (',
    '      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">',
    '        <CheckCircle2 className="h-3.5 w-3.5" /> In stock',
    "      </span>",
    "    );",
  "  }",
  "  if (!stock.inStock || stock.count === 0) {",
    '    return (',
    '      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-extrabold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">',
    '        <Ban className="h-3.5 w-3.5" /> Out of stock',
    "      </span>",
    "    );",
  "  }",
  "  return (",
    '    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-extrabold text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">',
    '      <CheckCircle2 className="h-3.5 w-3.5" /> In stock · {stock.count} left',
    "    </span>",
    "  );",
  "}",
  "",
].join("\n");

const STORE_MANUAL = [
  "",
  "function StoreManualSection() {",
  '  const [open, setOpen] = useState(false);',
  "  return (",
  '    <div className="mt-6 rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60">',
  '      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left">',
  '        <span className="text-[13.5px] font-extrabold text-slate-900 dark:text-white">📖 Store owner guide — how to run your shop</span>',
  '        <span className="text-[11px] font-bold text-[var(--ft-brand)]">{open ? "Hide" : "Show"}</span>',
  "      </button>",
  "      {open ? (",
  '        <div className="border-t border-slate-100 p-4 dark:border-slate-700">',
  '          <AppManual initialOpen="sell" />',
  "        </div>",
  "      ) : null}",
  "    </div>",
  "  );",
  "}",
  "",
].join("\n");

const APP_PAGE = [
  '"use client";',
  "",
  'import { useEffect, useState } from "react";',
  'import Link from "next/link";',
  'import { Download, Smartphone } from "lucide-react";',
  'import { AppShell } from "@/components/AppShell";',
  "",
  "export default function AppDownloadPage() {",
  "  const [installEvt, setInstallEvt] = useState<Event | null>(null);",
  "  const [installed, setInstalled] = useState(false);",
  "",
  "  useEffect(() => {",
  "    const handler = (e: Event) => { e.preventDefault(); setInstallEvt(e); };",
  '    window.addEventListener("beforeinstallprompt", handler);',
  '    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);',
  '    return () => window.removeEventListener("beforeinstallprompt", handler);',
  "  }, []);",
  "",
  "  const doInstall = async () => {",
  '    const evt = installEvt as (Event & { prompt?: () => Promise<void> }) | null;',
  "    if (!evt?.prompt) return;",
  "    await evt.prompt();",
  "    setInstallEvt(null);",
  "  };",
  "",
  "  return (",
  '    <AppShell active="app">',
  '      <div className="mx-auto w-full max-w-[720px] space-y-4">',
  '        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#13294b] via-[#1c5d99] to-sky-500 p-6 text-white">',
  '          <p className="font-display text-[26px] font-black tracking-tight">Finetroubles</p>',
  '          <p className="mt-1 text-[13px] font-semibold text-white/85">finetroubles.vercel.app — Share the moment. Keep the people.</p>',
  '          <p className="mt-3 max-w-lg text-[12.5px] leading-relaxed text-white/80">',
  "            Install the app for your own icon, instant loading and push notifications. Every share, download and",
  "            receipt carries the Finetroubles logo and web address.",
  "          </p>",
  "        </div>",
  "",
  "        {installed ? (",
  '          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-[13px] font-bold text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200">',
  "            ✓ Finetroubles is installed on this device.",
  "          </div>",
  "        ) : null}",
  "",
  '        <div className="card p-5">',
  '          <p className="text-[13.5px] font-extrabold text-slate-900 dark:text-white">Android & desktop (Chrome, Edge)</p>',
  '          <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-500 dark:text-slate-300">',
  "            Install Finetroubles like a native app. The same package can be published to Google Play as a Trusted",
  "            Web Activity, or downloaded as an APK.",
  "          </p>",
  "          <button",
  "            type=\"button\"",
  "            onClick={() => void doInstall()}",
  "            disabled={!installEvt}",
  '            className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--ft-brand)] text-[13.5px] font-extrabold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"',
  "          >",
  '            <Download className="h-4 w-4" /> {installEvt ? "Install Finetroubles app" : "Open in Chrome to install"}',
  "          </button>",
  '          <p className="mt-2 text-[11px] font-semibold leading-relaxed text-slate-400">',
  "            APK & Google Play: go to pwabuilder.com, enter finetroubles.vercel.app, choose Android, download the",
  "            signed package and upload it to the Play Console.",
  "          </p>",
  "        </div>",
  "",
  '        <div className="card p-5">',
  '          <p className="text-[13.5px] font-extrabold text-slate-900 dark:text-white">iPhone & iPad (Safari)</p>',
  '          <ol className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">',
  "            <li>1. Open finetroubles.vercel.app in Safari.</li>",
  "            <li>2. Tap the Share button (square with an arrow).</li>",
  '            <li>3. Tap “Add to Home Screen”, then Add.</li>',
  "            <li>4. The Finetroubles icon appears on your home screen and opens full screen.</li>",
  "          </ol>",
  '          <p className="mt-2 text-[11px] font-semibold leading-relaxed text-slate-400">',
  "            Apple App Store: publish the same package through App Store Connect, or keep Add-to-Home-Screen which",
  "            needs no review.",
  "          </p>",
  "        </div>",
  "",
  '        <div className="card p-5">',
  '          <p className="text-[13.5px] font-extrabold text-slate-900 dark:text-white">New here? Read the manual first.</p>',
  '          <p className="mt-1.5 text-[12.5px] text-slate-500 dark:text-slate-300">A complete illustrated guide for members and store owners.</p>',
  '          <Link href="/Manual" className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-[13px] font-extrabold text-white transition hover:bg-emerald-700">',
  '            <Smartphone className="h-4 w-4" /> Open the manual',
  "          </Link>",
  "        </div>",
  "      </div>",
  "    </AppShell>",
  "  );",
  "}",
  "",
].join("\n");


const copy = (from, to) => {
  const dest = path.join(R, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(SRC, from), dest);
};

/* ===== 1) staged files ===== */
copy("AppManual.tsx", "src/components/AppManual.tsx");
copy("ShareSheet.tsx", "src/components/ShareSheet.tsx");
log.push("staged: manual + share sheet");

/* ===== 2) MARKET API: stock + product reactions (appSettings, no migration) ===== */
{
  const f = path.join(R, "src/app/api/market/route.ts");
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(/(import \{[^}]*\} from "@\/db\/schema";)/, (m) => (m.includes("appSettings") ? m : m.replace("}", ", appSettings }")));
    l.push("appSettings import");
  }

  if (!s.includes("stockMap")) {
    const listOld = s.match(/  if \(action === "list"\) \{[\s\S]*?\n  \}/);
    if (listOld) {
      const listNew = [
        '  if (action === "list") {',
        '    const rows = await db.select().from(marketplaceItems).orderBy(desc(marketplaceItems.createdAt)).limit(60);',
        '    const ids = rows.map((r) => r.id);',
        '    const stockRows = ids.length ? await db.select().from(appSettings).where(inArray(appSettings.key, ids.map((i) => "stock:" + i))) : [];',
        '    const stockMap = new Map(stockRows.map((r2) => [r2.key, r2.value as { inStock?: boolean; count?: number; unlimited?: boolean }]));',
        '    const reactRows = ids.length ? await db.select().from(appSettings).where(inArray(appSettings.key, ids.map((i) => "preact:" + i))) : [];',
        '    const reactMap = new Map(reactRows.map((r2) => [r2.key, r2.value as Record<string, number> | undefined]));',
        '    const withMeta = rows.map((r) => ({',
        '      ...r,',
        '      stock: stockMap.get("stock:" + r.id) || { inStock: true, count: 0, unlimited: true },',
        '      reactionsTotal: Object.values((reactMap.get("preact:" + r.id) || {}) as Record<string, number>).reduce((n, v) => n + Number(v || 0), 0),',
        '    }));',
        '    return NextResponse.json({ items: withMeta });',
        '  }',
      ].join("\n");
      s = s.replace(listOld[0], listNew);
      l.push("list meta");
    }
  }

  if (!s.includes("singleStock")) {
    const singleOld = s.match(/  if \(action === "single"\) \{[\s\S]*?\n  \}/);
    if (singleOld) {
      const singleNew = [
        '  if (action === "single") {',
        '    const id = Number(p.get("id"));',
        '    const [row] = await db.select().from(marketplaceItems).where(eq(marketplaceItems.id, id)).limit(1);',
        '    if (!row) return NextResponse.json({ error: "Product not found" }, { status: 404 });',
        '    const singleStock = await db.select().from(appSettings).where(eq(appSettings.key, "stock:" + id)).limit(1);',
        '    const singleReact = await db.select().from(appSettings).where(eq(appSettings.key, "preact:" + id)).limit(1);',
        '    const comments = await db.select().from(productComments).where(eq(productComments.itemId, id)).orderBy(desc(productComments.createdAt));',
        '    return NextResponse.json({',
        '      item: row,',
        '      singleStock: (singleStock[0]?.value as { inStock?: boolean; count?: number; unlimited?: boolean } | undefined) || { inStock: true, count: 0, unlimited: true },',
        '      reactions: (singleReact[0]?.value as Record<string, number> | undefined) || {},',
        '      comments,',
        '    });',
        '  }',
      ].join("\n");
      s = s.replace(singleOld[0], singleNew);
      l.push("single meta");
    }
  }

  if (!s.includes('action === "product_react"')) {
    const anc = '  if (action === "product_comment") {';
    must(s.includes(anc), "product_comment anchor");
    s = s.replace(
      anc,
      [
        '  if (action === "product_react") {',
        '    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });',
        '    const itemId = Number((body as Record<string, unknown>).item_id);',
        '    const emoji = String((body as Record<string, unknown>).emoji || "❤️");',
        '    const key = "preact:" + itemId;',
        '    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);',
        '    const map = { ...((row?.value as Record<string, number>) || {}) } as Record<string, number>;',
        '    const myKey = emoji + ":" + me.id;',
        '    const already = map[myKey] === 1;',
        '    if (already) { delete map[myKey]; } else { map[myKey] = 1; }',
        '    await db.insert(appSettings).values({ key, value: map }).onConflictDoUpdate({ target: appSettings.key, set: { value: map, updatedAt: new Date() } });',
        '    const totals: Record<string, number> = {};',
        '    Object.keys(map).forEach((k) => { const e = k.split(":")[0]; totals[e] = (totals[e] || 0) + 1; });',
        '    return NextResponse.json({ ok: true, mine: !already, emoji, reactions: map, totals });',
        '  }',
        '',
        '  if (action === "product_reactions_get") {',
        '    const itemId = Number(p.get("item_id"));',
        '    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "preact:" + itemId)).limit(1);',
        '    const map = (row?.value as Record<string, number> | undefined) || {};',
        '    const mine = me ? Object.keys(map).filter((k) => k.endsWith(":" + me.id)).map((k) => k.split(":")[0]) : [];',
        '    const totals: Record<string, number> = {};',
        '    Object.keys(map).forEach((k) => { const e = k.split(":")[0]; totals[e] = (totals[e] || 0) + 1; });',
        '    return NextResponse.json({ ok: true, reactions: map, totals, mine });',
        '  }',
        '',
      ].join(" ") + anc,
    );
    l.push("product react");
  }

  fs.writeFileSync(f, s);
  log.push("market(" + l.join(",") + ")");
}

/* ===== 3) MarketplaceSpace: product form gets stock fields ===== */
{
  const f = path.join(R, "src/app/MarketplaceSpace/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!s.includes("in_stock")) {
    s = s.replace(
      'useState({ title: "", description: "", price: "", currency: "USD", category: "electronics", location: "", image: "" })',
      'useState({ title: "", description: "", price: "", currency: "USD", category: "electronics", location: "", image: "", in_stock: true, stock_count: "", unlimited_stock: true })',
    );
    l.push("form state");
  }

  if (!s.includes("in_stock: form.in_stock")) {
    const m = s.match(/(images:\s*form\.image\s*\?\s*\[form\.image\]\s*:\s*\[[^\]]*\]\s*,?)/);
    if (m) {
      s = s.replace(
        m[1],
        m[1] + "\n            in_stock: form.in_stock,\n            stock_count: Number(form.stock_count) || 0,\n            unlimited_stock: form.unlimited_stock,",
      );
      l.push("submit stock");
    } else log.push("submit anchor shifted");
  }

  if (!s.includes("Is this product in stock?")) {
    const locA = /(<Field label="Location">)/;
    if (locA.test(s)) {
      s = s.replace(
        locA,
        [
          '<Field label="Is this product in stock?">',
          '  <div className="flex flex-wrap items-center gap-2">',
          '    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-bold dark:border-slate-700">',
          '      <input type="checkbox" checked={form.in_stock} onChange={(e) => setForm({ ...form, in_stock: e.target.checked, unlimited_stock: e.target.checked ? form.unlimited_stock : false })} className="h-4 w-4 accent-sky-500" />',
          "      In stock",
          "    </label>",
          '    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-bold dark:border-slate-700">',
          '      <input type="checkbox" checked={form.unlimited_stock} onChange={(e) => setForm({ ...form, unlimited_stock: e.target.checked })} className="h-4 w-4 accent-sky-500" />',
          "      Unlimited",
          "    </label>",
          '    {!form.unlimited_stock ? (',
          '      <input type="number" min={0} value={form.stock_count} onChange={(e) => setForm({ ...form, stock_count: e.target.value })} placeholder="How many left" className="h-11 w-36 rounded-xl border border-slate-200 bg-white px-3 text-[14px] outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100" />',
          "    ) : null}",
          "  </div>",
          "</Field>",
          "$1",
        ].join("\n"),
      );
      l.push("stock UI");
    } else l.push("stock UI anchor shifted");
  }

  fs.writeFileSync(f, s);
  log.push("spaceForm(" + l.join(",") + ")");
}

/* ===== 4) ProductDetail: stock badge, reactions, share ===== */
{
  const f = path.join(R, "src/app/ProductDetail/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!s.includes("ShareSheet")) {
    s = s.replace(
      'import PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";',
      'import PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";\nimport ShareSheet, { type ShareTarget } from "@/components/ShareSheet";',
    );
    l.push("share import");
  }

  if (!s.includes("myReacts")) {
    const stA = '  const [receipt, setReceipt] = useState("");';
    if (s.includes(stA)) {
      s = s.replace(
        stA,
        stA +
          '\n  const [myReacts, setMyReacts] = useState<string[]>([]);\n  const [reactTotals, setReactTotals] = useState<Record<string, number>>({});\n  const [shareOpen, setShareOpen] = useState(false);',
      );
      l.push("detail state");
    }
    const effA = /(\n\s*useEffect\(\(\) => \{[\s\S]*?\n\s*\}, \[id\]\);\n)/;
    if (effA.test(s)) {
      s = s.replace(
        effA,
        "$1\n  useEffect(() => {\n    if (!id) return;\n    api<{ mine: string[]; totals: Record<string, number> }>(\"/api/market?action=product_reactions_get&item_id=\" + id)\n      .then((d) => { setMyReacts(d.mine || []); setReactTotals(d.totals || {}); })\n      .catch(() => undefined);\n  }, [id]);\n",
      );
      l.push("react fetch");
    }
    s += "\n" + DETAIL_HELPERS + "\n";
    l.push("detail helpers");
  }

  fs.writeFileSync(f, s);
  log.push("productDetail(" + l.join(",") + ")");
}

/* ===== 5) Profile: Guide tab ===== */
{
  const f = path.join(R, "src/app/Profile/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('key: "guide"')) {
    s = s.replace('  { key: "media", label: "Media" },', '  { key: "media", label: "Media" },\n  { key: "guide", label: "📖 Guide" },');
    s = s.replace(
      'import { useMe } from "@/lib/hooks";',
      'import { useMe } from "@/lib/hooks";\nimport AppManual from "@/components/AppManual";',
    );
    const savedA = '              {tab === "saved" &&';
    if (s.includes(savedA)) {
      s = s.replace(savedA, '              {tab === "guide" && (\n                <div className="card p-4 sm:p-5">\n                  <AppManual />\n                </div>\n              )}\n\n' + savedA);
      log.push("profile guide tab");
    } else log.push("guide anchor shifted");
  } else log.push("profile guide ok");
  fs.writeFileSync(f, s);
}

/* ===== 6) MarketplaceSpace: store-owner manual ===== */
{
  const f = path.join(R, "src/app/MarketplaceSpace/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("AppManual")) {
    s = s.replace(
      'import StorePhotoEditor from "@/components/StorePhotoEditor";',
      'import StorePhotoEditor from "@/components/StorePhotoEditor";\nimport AppManual from "@/components/AppManual";',
    );
    s += "\n" + STORE_MANUAL + "\n";
    log.push("store manual component");
  } else log.push("store manual ok");
  if (!s.includes("<StoreManualSection")) {
    s = s.replace(/(<\/AppShell>\n  \);\n})/, "  <StoreManualSection />\n$1");
    log.push("store manual render");
  }
  fs.writeFileSync(f, s);
}

/* ===== 7) /Manual + /App pages ===== */
{
  const dir = path.join(R, "src/app/Manual");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, "page.tsx"),
    '"use client";\n\nimport Link from "next/link";\nimport { AppShell } from "@/components/AppShell";\nimport AppManual from "@/components/AppManual";\n\nexport default function ManualPage() {\n  return (\n    <AppShell active="manual">\n      <div className="mx-auto w-full max-w-[820px]">\n        <AppManual />\n        <div className="mt-5 flex flex-wrap gap-2">\n          <Link href="/NewsFeed" className="rounded-full bg-[var(--ft-brand)] px-4 py-2 text-[12px] font-extrabold text-white">Open the app</Link>\n          <Link href="/App" className="rounded-full border border-slate-200 px-4 py-2 text-[12px] font-extrabold text-slate-600 dark:border-slate-700 dark:text-slate-300">Get the app</Link>\n        </div>\n      </div>\n    </AppShell>\n  );\n}\n',
  );
  log.push("/Manual page");

  const dir2 = path.join(R, "src/app/App");
  fs.mkdirSync(dir2, { recursive: true });
  fs.writeFileSync(path.join(dir2, "page.tsx"), APP_PAGE);
  log.push("/App page");
}

/* ===== 8) manifest ===== */
{
  const f = path.join(R, "public/manifest.json");
  const manifest = {
    name: "Finetroubles — Social & Marketplace",
    short_name: "Finetroubles",
    description: "Share the moment. Keep the people. Social network, marketplace, games and live streaming.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#13294b",
    theme_color: "#13294b",
    categories: ["social", "shopping", "entertainment"],
    icons: [
      { src: "/images/hero-young.jpg", sizes: "512x512", type: "image/jpeg", purpose: "any" },
      { src: "/images/hero-young.jpg", sizes: "192x192", type: "image/jpeg", purpose: "any" },
    ],
  };
  fs.writeFileSync(f, JSON.stringify(manifest, null, 2));
  log.push("manifest");
}

/* ===== 9) sw registration ===== */
{
  const f = path.join(R, "src/app/layout.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("serviceWorker")) {
    s = s.replace(
      "</body>",
      "        <script dangerouslySetInnerHTML={{ __html: `if ('serviceWorker' in navigator) { window.addEventListener('load', function(){ navigator.serviceWorker.register('/sw.js').catch(function(){}); }); }` }} />\n      </body>",
    );
    fs.writeFileSync(f, s);
    log.push("sw registration");
  } else log.push("sw ok");
}

/* ===== 10) homepage manual link ===== */
{
  const f = path.join(R, "src/app/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('href="/Manual"')) {
    const m = s.match(/(href="\/UserManual")/);
    if (m) {
      s = s.replace(m[1], 'href="/Manual"');
      log.push("homepage manual link");
    } else {
      s = s.replace(/(<a href="\/NewsFeed")/, '<a href="/Manual" aria-label="How to use Finetroubles"$1'.replace('$1"', '" $1'));
      log.push("homepage manual fallback");
    }
  } else log.push("homepage ok");
  fs.writeFileSync(f, s);
}

fs.writeFileSync(path.join(R, "patch-log.txt"), log.join(" | "));
console.log("FEATURES PATCHED:", log.join(" | "));

/* ===== appended code (declared before use above) ===== */





