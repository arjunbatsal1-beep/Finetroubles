import fs from "node:fs";

const f = "/tmp/orig/src/app/ProductDetail/page.tsx";
let s = fs.readFileSync(f, "utf8");
const log = [];

/* stock badge under the price */
if (!s.includes("<ProductStockBadge")) {
  const a = '                <p className="mt-2 font-display text-[32px] font-black text-sky-600">{fmtMoney(item.price, item.currency)}</p>';
  if (s.includes(a)) {
    s = s.replace(a, a + '\n                <div className="mt-2"><ProductStockBadge stock={item.stock} /></div>');
    log.push("stock badge");
  } else log.push("price anchor shifted");
}

/* social row before Payment instructions */
if (!s.includes("<ProductSocialRow")) {
  const a = '                  <SectionLabel>Payment instructions</SectionLabel>';
  if (s.includes(a)) {
    const block = [
      "                <ProductSocialRow",
      "                  item={item as Item & { stock?: { inStock?: boolean; count?: number; unlimited?: boolean } }}",
      "                  onShare={() => setShareOpen(true)}",
      "                  onReact={(emoji) => {",
      '                    api<{ mine: boolean; totals: Record<string, number> }>("/api/market?action=product_react", {',
      '                      method: "POST",',
      "                      body: JSON.stringify({ item_id: item.id, emoji }),",
      "                    })",
      "                      .then((d) => { setReactTotals(d.totals || {}); setMyReacts((prev) => (d.mine ? [...prev, emoji] : prev.filter((x) => x !== emoji))); })",
      "                      .catch((err) => notify.error((err as Error).message));",
      "                  }}",
      "                  myReacts={myReacts}",
      "                  reactTotals={reactTotals}",
      "                />",
      "",
    ].join("\n");
    s = s.replace(a, block + a);
    log.push("social row");
  } else log.push("payment anchor shifted");
}

/* share sheet render */
if (!s.includes("{shareOpen &&")) {
  const a = /(<\/AppShell>\n  \);\n})/;
  if (a.test(s)) {
    s = s.replace(
      a,
      '  {shareOpen && item ? (\n    <ShareSheet\n      target={{ kind: "product", id: item.id, title: item.title, imageUrl: item.images?.[0], price: item.price, currency: item.currency, authorName: item.sellerName }}\n      onClose={() => setShareOpen(false)}\n    />\n  ) : null}\n$1',
    );
    log.push("share sheet");
  }
}

/* manual render */
if (!s.includes("Here is how it all works")) {
  const a = /(<\/AppShell>\n  \);\n})/;
  if (a.test(s)) {
    s = s.replace(
      a,
      '  <div className="mx-auto w-full max-w-[820px] px-4 pb-10">\n    <div className="card mt-6 p-4">\n      <p className="mb-2 text-[13px] font-extrabold text-slate-900 dark:text-white">📖 New to Finetroubles? Here is how it all works</p>\n      <AppManual initialOpen="buy" />\n    </div>\n  </div>\n$1',
    );
    log.push("manual render");
  }
}

fs.writeFileSync(f, s);
console.log("PD FIX:", log.join(" | "));
