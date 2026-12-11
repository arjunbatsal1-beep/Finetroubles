import fs from "node:fs";

const f = "/tmp/orig/src/app/ProductDetail/page.tsx";
let s = fs.readFileSync(f, "utf8");
const log = [];

if (!s.includes("import ShareSheet")) {
  s = s.replace(
    'import AppManual from "@/components/AppManual";',
    'import AppManual from "@/components/AppManual";\nimport ShareSheet from "@/components/ShareSheet";',
  );
  log.push("shareSheet import");
}
if (!/\bShare2\b/.test(s.split("\n").find((x) => x.includes('from "lucide-react"')) || "")) {
  s = s.replace("  ArrowLeft, ShieldCheck,", "  ArrowLeft, ShieldCheck, Share2,");
  log.push("Share2 icon");
}

/* collapse duplicate ShareSheet renders into one */
const firstIdx = s.indexOf("  {shareOpen && item ? (");
if (firstIdx >= 0) {
  const secondIdx = s.indexOf("  {shareOpen && item ? (", firstIdx + 1);
  if (secondIdx >= 0) {
    /* find the end of the last one */
    const lastEnd = s.lastIndexOf("  ) : null}", s.lastIndexOf("<ShareSheet"));
    if (lastEnd > secondIdx) {
      const single = [
        "  {shareOpen && item ? (",
        "    <ShareSheet",
        '      target={{ kind: "product", id: item.id, title: item.title, imageUrl: item.images?.[0], price: item.price, currency: item.currency, authorName: item.sellerName }}',
        "      onClose={() => setShareOpen(false)}",
        "    />",
        "  ) : null}",
      ].join("\n");
      s = s.slice(0, firstIdx) + single + "\n" + s.slice(lastEnd + "  ) : null}".length + 1);
      log.push("deduped share renders");
    }
  } else log.push("share render single");
} else log.push("no share render");

if (!s.includes("function ProductSocialRow")) {
  const L = [];
  L.push("", "function ProductSocialRow({", "  item,", "  onShare,", "  onReact,", "  myReacts,", "  reactTotals,", "}: {", "  item: { id: number; title: string };", "  onShare: () => void;", "  onReact: (emoji: string) => void;", "  myReacts: string[];", "  reactTotals: Record<string, number>;", "}) {", '  const emojis = ["❤️", "🔥", "👍", "😂", "😍"];', "  return (", '    <div className="card p-4">', "      <SectionLabel>Reactions &amp; share</SectionLabel>", '      <div className="mt-3 flex flex-wrap items-center gap-2">', "        {emojis.map((e) => {", "          const mine = myReacts.includes(e);", "          const total = reactTotals[e] || 0;", "          return (", "            <button", "              key={e}", '              type="button"', "              onClick={() => onReact(e)}", "              className={", '                "inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-bold transition active:scale-90 " +', '                (mine ? "bg-[var(--ft-brand)] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-100")', "              }", "              aria-pressed={mine}", "            >", "              <span>{e}</span>", "              {total > 0 ? <span className=\"tabular-nums\">{total}</span> : null}", "            </button>", "          );", "        })}", "        <button", '          type="button"', "          onClick={onShare}", '          className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ft-brand)] px-4 py-2 text-[12px] font-extrabold text-white transition hover:brightness-110 active:scale-95"', "        >", '          <Share2 className="h-4 w-4" /> Share', "        </button>", "      </div>", '      <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">', "        Your reaction and comment are visible to other buyers. Shares carry the Finetroubles logo and link.", "      </p>", "    </div>", "  );", "}", "");
  s += "\n" + L.join("\n") + "\n";
  log.push("social row helper");
} else log.push("social row ok");

fs.writeFileSync(f, s);
console.log("PD FINAL:", log.join(" | "));
