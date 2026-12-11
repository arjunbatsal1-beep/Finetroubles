import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* 1) MarketplaceExperience: guard stock count */
{
  const f = R + "/src/app/Marketplace/MarketplaceExperience.tsx";
  let s = fs.readFileSync(f, "utf8");
  s = s.split("item.stock.count > 0").join("(item.stock.count || 0) > 0").split("{item.stock.count} left").join("{item.stock.count || 0} left");
  fs.writeFileSync(f, s);
  log.push("listing guard");
}

/* 2) MarketplaceSpace: dedupe isAdminOwner + reset-form shapes */
{
  const f = R + "/src/app/MarketplaceSpace/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const first = s.indexOf("  const isAdminOwner = Boolean(meData?.isAdminOwner);");
  const second = s.indexOf("  const isAdminOwner = Boolean(meData?.isAdminOwner);", first + 1);
  if (second > first) {
    s = s.slice(0, second) + s.slice(second + "  const isAdminOwner = Boolean(meData?.isAdminOwner);\n".length);
    log.push("dedupe isAdminOwner");
  }
  const v1a = 'setForm({ title: "", description: "", price: "", currency: "USD", category: "electronics", location: defaultLocation, image: "" })';
  const v1b = 'setForm({ title: "", description: "", price: "", currency: "USD", category: "electronics", location: defaultLocation, image: "", in_stock: true, stock_count: "", unlimited_stock: true })';
  const v2a = 'setForm({ title: "", description: "", price: "", currency: "USD", category: "electronics", location: "", image: "" })';
  const v2b = 'setForm({ title: "", description: "", price: "", currency: "USD", category: "electronics", location: "", image: "", in_stock: true, stock_count: "", unlimited_stock: true })';
  while (s.includes(v1a)) { s = s.replace(v1a, v1b); }
  while (s.includes(v2a)) { s = s.replace(v2a, v2b); }
  log.push("reset shapes");
  fs.writeFileSync(f, s);
}

/* 3) ProductDetail: ShareSheet import + social row helper */
{
  const f = R + "/src/app/ProductDetail/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("import ShareSheet")) {
    s = s.replace(
      'import AppManual from "@/components/AppManual";',
      'import AppManual from "@/components/AppManual";\nimport ShareSheet from "@/components/ShareSheet";',
    );
    log.push("shareSheet import");
  }
  if (!s.includes("function ProductSocialRow")) {
    const L = [];
    L.push("", "function ProductSocialRow({", "  item,", "  onShare,", "  onReact,", "  myReacts,", "  reactTotals,", "}: {", "  item: { id: number; title: string };", "  onShare: () => void;", "  onReact: (emoji: string) => void;", "  myReacts: string[];", "  reactTotals: Record<string, number>;", "}) {", '  const emojis = ["❤️", "🔥", "👍", "😂", "😍"];', "  return (", '    <div className="card p-4">', "      <SectionLabel>Reactions &amp; share</SectionLabel>", '      <div className="mt-3 flex flex-wrap items-center gap-2">', "        {emojis.map((e) => {", "          const mine = myReacts.includes(e);", "          const total = reactTotals[e] || 0;", "          return (", "            <button", "              key={e}", '              type="button"', "              onClick={() => onReact(e)}", "              className={", '                "inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-bold transition active:scale-90 " +', '                (mine ? "bg-[var(--ft-brand)] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100")', "              }", "              aria-pressed={mine}", "            >", "              <span>{e}</span>", "              {total > 0 ? <span className=\"tabular-nums\">{total}</span> : null}", "            </button>", "          );", "        })}", "        <button", '          type="button"', "          onClick={onShare}", '          className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ft-brand)] px-4 py-2 text-[12px] font-extrabold text-white transition hover:brightness-110 active:scale-95"', "        >", '          <Share2 className="h-4 w-4" /> Share', "        </button>", "      </div>", '      <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">', "        Your reaction and comment are visible to other buyers. Shares carry the Finetroubles logo and link.", "      </p>", "    </div>", "  );", "}", "");
    s += "\n" + L.join("\n") + "\n";
    log.push("social row helper");
  }
  fs.writeFileSync(f, s);
}

/* 4) ShareSheet staging: Facebook icon */
{
  const f = R + "/src/components/ShareSheet.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (s.includes("Facebook")) {
    s = s.split('Facebook,').join("").split('import { ').join('import { ').replace('import {  Copy', 'import { Copy');
    s = s.replace('import { Check,  Copy, Link2', 'import { Check, Copy, Link2');
    if (!/Globe/.test(s.split("\n").find((x) => x.includes('from "lucide-react"')) || "")) {
      s = s.replace('} from "lucide-react";', '  Globe,\n} from "lucide-react";');
    }
    s = s.split('return <Facebook className="h-4 w-4" />;').join('return <Globe className="h-4 w-4" />;');
    fs.writeFileSync(f, s);
    fs.writeFileSync("/app/deliverables/deploy/ShareSheet.tsx", s);
    log.push("shareSheet icons");
  }
}

console.log("FIX BATCH B:", log.join(" | "));
