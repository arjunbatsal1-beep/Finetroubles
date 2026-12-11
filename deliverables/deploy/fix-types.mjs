import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* ---- MarketplaceSpace: form state + AppManual import ---- */
{
  const f = R + "/src/app/MarketplaceSpace/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!s.includes("in_stock: true")) {
    s = s.replace(
      /useState\(\{([^}]*title: "")([^}]*)\}\)/,
      (m, a, b) => `useState({${a}, in_stock: true, stock_count: "", unlimited_stock: true${b}})`,
    );
    l.push("form state");
  }

  if (!s.includes("import AppManual")) {
    s = s.replace(
      'import StorePhotoEditor from "@/components/StorePhotoEditor";',
      'import StorePhotoEditor from "@/components/StorePhotoEditor";\nimport AppManual from "@/components/AppManual";',
    );
    l.push("AppManual import");
  }

  fs.writeFileSync(f, s);
  log.push("spacePage(" + l.join(",") + ")");
}

/* ---- Marketplace Item type: add stock ---- */
{
  const f = R + "/src/app/Marketplace/OriginalMarketplacePage.tsx";
  let m = fs.readFileSync(f, "utf8");
  if (!m.includes("  stock?:")) {
    const typeIdx = m.indexOf("export type Item = {");
    if (typeIdx >= 0) {
      const end = m.indexOf("};", typeIdx);
      m = m.slice(0, end) + "  stock?: { inStock?: boolean; count?: number; unlimited?: boolean };\n" + m.slice(end);
      fs.writeFileSync(f, m);
      log.push("Item.stock type");
    } else log.push("Item type not found");
  } else log.push("Item.stock ok");
}

/* ---- ProductDetail: Share2 icon ---- */
{
  const f = R + "/src/app/ProductDetail/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!/\bShare2\b/.test(s.split("\n").find((x) => x.includes('from "lucide-react"')) || "")) {
    s = s.replace(/} from "lucide-react";/, "  Share2,\n} from \"lucide-react\";");
    fs.writeFileSync(f, s);
    log.push("Share2 icon");
  } else log.push("Share2 ok");
}

console.log("TYPES FIX:", log.join(" | "));
