import fs from "node:fs";

const R = "/tmp/orig";
const SRC = "/app/deliverables/deploy";
const log = [];

/* ---- 1) ShareSheet: lucide-react here has no Facebook icon ---- */
{
  const f = R + "/src/components/ShareSheet.tsx";
  let s = fs.readFileSync(f, "utf8");
  s = s.replace(
    'import { Check, Copy, Facebook, Link2, MessageCircle, Send, Share2, Store, Users } from "lucide-react";',
    'import { Check, Copy, Globe, Link2, MessageCircle, Send, Share2, Store, Users } from "lucide-react";',
  );
  s = s.replace(/if \(key === "facebook"\) return <Facebook className="h-4 w-4" \/>;/, 'if (key === "facebook") return <Globe className="h-4 w-4" />;');
  fs.writeFileSync(f, s);
  /* keep staging in sync */
  fs.writeFileSync(SRC + "/ShareSheet.tsx", s);
  log.push("shareSheet icons");
}

/* ---- 2) ChatHeads: useCallback + null-safe filter (fix staging too) ---- */
{
  const f = R + "/src/components/ChatHeads.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("import { useCallback")) {
    s = s.replace(
      'import { useEffect, useMemo, useRef, useState } from "react";',
      'import { useCallback, useEffect, useMemo, useRef, useState } from "react";',
    );
    log.push("chatheads useCallback");
  }
  s = s.replace(
    '      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => Boolean(x) && x.unread > 0)',
    '      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => x !== null && x.unread > 0)',
  );
  fs.writeFileSync(f, s);
  fs.writeFileSync(SRC + "/ChatHeads.tsx", s);
  log.push("chatheads filter");
}

/* ---- 3) market route: product_reactions_get lives in POST → read id from body ---- */
{
  const f = R + "/src/app/api/market/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const block = s.match(/  if \(action === "product_reactions_get"\) \{[\s\S]*?\n  \}/);
  if (block) {
    const fixed = block[0].replace(
      'const itemId = Number(p.get("item_id"));',
      'const itemId = Number((body as Record<string, unknown>).item_id);',
    );
    s = s.replace(block[0], fixed);
    log.push("reactions_get body id");
  } else log.push("reactions_get block missing");
  fs.writeFileSync(f, s);
}

/* ---- 4) ProductDetail: ensure ShareSheet import exists ---- */
{
  const f = R + "/src/app/ProductDetail/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('import ShareSheet')) {
    s = s.replace(
      'import { api, fmtCoins, fmtMoney } from "@/lib/api";',
      'import { api, fmtCoins, fmtMoney } from "@/lib/api";\nimport ShareSheet, { type ShareTarget } from "@/components/ShareSheet";',
    );
    log.push("shareSheet import (api form)");
  } else log.push("shareSheet import ok");
  fs.writeFileSync(f, s);
}

console.log("FINAL FIX:", log.join(" | "));
