import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* ---- 1) Space product form: stock UI after the Category field grid ---- */
{
  const f = R + "/src/app/MarketplaceSpace/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("Is this product in stock?")) {
    const anchor = '        <Field label="Product Photo">';
    if (!s.includes(anchor)) { console.error("MISS product photo anchor"); process.exit(2); }
    const ui = [
      '        <Field label="Is this product in stock?">',
      '          <div className="flex flex-wrap items-center gap-2">',
      '            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-bold dark:border-slate-700">',
      '              <input type="checkbox" checked={form.in_stock} onChange={(e) => setForm({ ...form, in_stock: e.target.checked, unlimited_stock: e.target.checked ? form.unlimited_stock : false })} className="h-4 w-4 accent-sky-500" />',
      "              In stock",
      "            </label>",
      '            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[12px] font-bold dark:border-slate-700">',
      '              <input type="checkbox" checked={form.unlimited_stock} onChange={(e) => setForm({ ...form, unlimited_stock: e.target.checked })} className="h-4 w-4 accent-sky-500" />',
      "              Unlimited",
      "            </label>",
      '            {!form.unlimited_stock ? (',
      '              <input type="number" min={0} value={form.stock_count} onChange={(e) => setForm({ ...form, stock_count: e.target.value })} placeholder="How many left" className="h-11 w-36 rounded-xl border border-slate-200 bg-white px-3 text-[14px] outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100" />',
      "            ) : null}",
      "          </div>",
      "        </Field>",
      "",
    ].join("\n");
    s = s.replace(anchor, ui + anchor);
    log.push("stock UI added");
  } else log.push("stock UI ok");

  /* submit body must carry stock fields */
  if (!s.includes("in_stock: form.in_stock")) {
    const m = s.match(/(images:\s*form\.image\s*\?\s*\[form\.image\]\s*:\s*\[[^\]]*\]\s*,?)/);
    if (m) {
      s = s.replace(
        m[1],
        m[1] + "\n            in_stock: form.in_stock,\n            stock_count: Number(form.stock_count) || 0,\n            unlimited_stock: form.unlimited_stock,",
      );
      log.push("submit stock fields");
    } else {
      /* fallback: extend the create payload by matching the api call block */
      const a = s.indexOf('/api/market?action=create"');
      if (a > 0) {
        const bodyIdx = s.indexOf("body: JSON.stringify({", a);
        if (bodyIdx > 0) {
          const ins = bodyIdx + "body: JSON.stringify({".length;
          s = s.slice(0, ins) + "\n            in_stock: form.in_stock,\n            stock_count: Number(form.stock_count) || 0,\n            unlimited_stock: form.unlimited_stock," + s.slice(ins);
          log.push("submit stock (fallback)");
        }
      }
    }
  } else log.push("submit stock ok");
  fs.writeFileSync(f, s);
}

/* ---- 2) ProductDetail: reaction fetch + share button + stock badge + manual ---- */
{
  const f = R + "/src/app/ProductDetail/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!s.includes("AppManual")) {
    s = s.replace(
      'import { useMe } from "@/lib/hooks";',
      'import { useMe } from "@/lib/hooks";\nimport AppManual from "@/components/AppManual";',
    );
    l.push("manual import");
  }

  if (!s.includes("product_reactions_get")) {
    /* find the first useEffect in the inner component and append ours after it */
    const ue = s.match(/useEffect\(\(\) => \{[\s\S]*?\}, \[[^\]]*\]\);\n/);
    if (ue) {
      const insertAt = s.indexOf(ue[0]) + ue[0].length;
      const block = [
        "  useEffect(() => {",
        "    if (!id) return;",
        '    api<{ mine: string[]; totals: Record<string, number> }>("/api/market?action=product_reactions_get&item_id=" + id)',
        "      .then((d) => { setMyReacts(d.mine || []); setReactTotals(d.totals || {}); })",
        "      .catch(() => undefined);",
        "  }, [id]);",
        "",
      ].join("\n");
      s = s.slice(0, insertAt) + block + s.slice(insertAt);
      l.push("react fetch");
    } else l.push("useEffect anchor shifted");
  }

  /* stock badge: render under the price */
  if (!s.includes("<ProductStockBadge")) {
    const priceA = /(<p className="[^"]*font-black[^"]*">\{fmtMoney\(item\.price, item\.currency\)\}<\/p>)/;
    if (priceA.test(s)) {
      s = s.replace(priceA, "$1\n        <div className=\"mt-2\"><ProductStockBadge stock={item.stock} /></div>");
      l.push("stock badge");
    } else l.push("stock badge anchor shifted");
  }

  /* social row (reactions + share) before the payment section */
  if (!s.includes("<ProductSocialRow")) {
    const payA = /(\{\/\* Payment methods[\s\S]*?<SectionLabel>)/;
    if (payA.test(s)) {
      s = s.replace(payA, "<ProductSocialRow\n            item={item as Item & { stock?: { inStock?: boolean; count?: number; unlimited?: boolean } }}\n            onShare={() => setShareOpen(true)}\n            onReact={(emoji) => {\n              api<{ mine: boolean; totals: Record<string, number> }>(\"/api/market?action=product_react\", {\n                method: \"POST\",\n                body: JSON.stringify({ item_id: item.id, emoji }),\n              })\n                .then((d) => { setReactTotals(d.totals || {}); setMyReacts((prev) => (d.mine ? [...prev, emoji] : prev.filter((x) => x !== emoji))); })\n                .catch((err) => notify.error((err as Error).message));\n            }}\n            myReacts={myReacts}\n            reactTotals={reactTotals}\n          />\n          $1");
      l.push("social row");
    } else l.push("social row anchor shifted");
  }

  /* share sheet render */
  if (!s.includes("{shareOpen ?")) {
    const shellA = /(<\/AppShell>\n  \);\n})/;
    if (shellA.test(s)) {
      s = s.replace(shellA, "  {shareOpen && item ? (\n    <ShareSheet\n      target={{ kind: \"product\", id: item.id, title: item.title, imageUrl: item.images?.[0], price: item.price, currency: item.currency, authorName: item.sellerName }}\n      onClose={() => setShareOpen(false)}\n    />\n  ) : null}\n$1");
      l.push("share sheet render");
    }
  }

  /* manual card at the bottom of the product page */
  if (!s.includes("<AppManual")) {
    /* AppManual import already added above; render a compact guide card */
    const shellA = /(<\/AppShell>\n  \);\n})/;
    if (shellA.test(s)) {
      s = s.replace(shellA, "  <div className=\"mx-auto w-full max-w-[820px] px-4 pb-8\">\n    <div className=\"card mt-6 p-4\">\n      <p className=\"mb-2 text-[13px] font-extrabold text-slate-900 dark:text-white\">📖 New to Finetroubles? Here's how it all works</p>\n      <AppManual initialOpen=\"buy\" />\n    </div>\n  </div>\n$1");
      l.push("manual render");
    }
  }

  fs.writeFileSync(f, s);
  log.push("productDetail(" + l.join(",") + ")");
}

/* ---- 3) Marketplace listing: stock badge on cards ---- */
{
  const f = R + "/src/app/Marketplace/MarketplaceExperience.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("In stock ·")) {
    /* extend the Item type */
    s = s.replace(
      "  paymentStatus: string;\n  createdAt: string;\n};",
      "  paymentStatus: string;\n  createdAt: string;\n  stock?: { inStock?: boolean; count?: number; unlimited?: boolean };\n  reactionsTotal?: number;\n};",
    );
    /* badge in the card */
    s = s.replace(
      '        {item.paymentStatus === "sold" ? (',
        '        {item.stock && !item.stock.unlimited && item.stock.count === 0 ? (\n          <span className="absolute right-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[9.5px] font-extrabold text-white">Out of stock</span>\n        ) : item.stock && !item.stock.unlimited && item.stock.count > 0 ? (\n          <span className="absolute right-2 top-2 rounded-full bg-emerald-500 px-2 py-0.5 text-[9.5px] font-extrabold text-white">{item.stock.count} left</span>\n        ) : item.paymentStatus === "sold" ? (',
    );
    log.push("listing stock badge");
  } else log.push("listing badge ok");
  fs.writeFileSync(f, s);
}

/* ---- 4) Homepage: manual link ---- */
{
  const f = R + "/src/app/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('href="/Manual"')) {
    /* insert a manual CTA right after the NewsFeed hero CTA */
    const news = s.indexOf('href="/NewsFeed"');
    if (news > 0) {
      /* find the closing </a> of that link */
      const endA = s.indexOf("</a>", news);
      if (endA > 0) {
        const insertAt = endA + 4;
        const cta = '\n              <Link href="/Manual" className="inline-flex items-center gap-2 rounded-full border-2 border-white/60 px-6 py-3 text-[14px] font-bold text-white transition hover:bg-white/15">📖 How it works</Link>';
        s = s.slice(0, insertAt) + cta + s.slice(insertAt);
        log.push("homepage manual CTA");
      }
    } else log.push("homepage newsfeed anchor shifted");
  } else log.push("homepage ok");
  fs.writeFileSync(f, s);
}

fs.writeFileSync(R + "/patch-log2.txt", log.join(" | "));
console.log("FIX2:", log.join(" | "));
