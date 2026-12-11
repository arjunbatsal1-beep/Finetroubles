import fs from "node:fs";

const f = "/tmp/orig/src/app/ProductDetail/page.tsx";
let s = fs.readFileSync(f, "utf8");

const anchor = "            {/* payment flow */}";
if (!s.includes(anchor)) { console.error("MISS anchor"); process.exit(2); }

const L = [
  "            <ProductSocialRow",
  "              item={item as Item & { stock?: { inStock?: boolean; count?: number; unlimited?: boolean } }}",
  "              onShare={() => setShareOpen(true)}",
  "              onReact={(emoji) => {",
  '                api<{ mine: boolean; totals: Record<string, number> }>("/api/market?action=product_react", {',
  '                  method: "POST",',
  "                  body: JSON.stringify({ item_id: item.id, emoji }),",
  "                })",
  "                  .then((d) => { setReactTotals(d.totals || {}); setMyReacts((prev) => (d.mine ? [...prev, emoji] : prev.filter((x) => x !== emoji))); })",
  "                  .catch((err) => notify.error((err as Error).message));",
  "              }}",
  "              myReacts={myReacts}",
  "              reactTotals={reactTotals}",
  "            />",
  "",
];

s = s.replace(anchor, L.join("\n") + anchor);
fs.writeFileSync(f, s);
console.log("social row inserted");
