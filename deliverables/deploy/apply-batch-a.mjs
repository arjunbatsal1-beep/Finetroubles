import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* 1) FAVOURITES API */
{
  const f = R + "/src/app/api/market/route.ts";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('action === "favourites_get"')) {
    const anc = '  if (action === "product_react") {';
    if (!s.includes(anc)) { console.error("MISS react anchor"); process.exit(2); }
    const L = [];
    L.push('  if (action === "favourites_get") {');
    L.push('    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });');
    L.push('    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "favourites:" + me.id)).limit(1);');
    L.push('    const ids = ((row?.value as { items?: number[] })?.items as number[]) || [];');
    L.push('    const items = ids.length ? await db.select().from(marketplaceItems).where(inArray(marketplaceItems.id, ids)) : [];');
    L.push('    return NextResponse.json({ ok: true, ids, items });');
    L.push('  }');
    L.push('');
    L.push('  if (action === "favourite_toggle") {');
    L.push('    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });');
    L.push('    const itemId = Number((body as Record<string, unknown>).item_id);');
    L.push('    if (!itemId) return NextResponse.json({ error: "item_id is required" }, { status: 400 });');
    L.push('    const key = "favourites:" + me.id;');
    L.push('    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);');
    L.push('    const list = (((row?.value as { items?: number[] })?.items as number[]) || []).slice();');
    L.push('    const has = list.includes(itemId);');
    L.push('    const next = has ? list.filter((i) => i !== itemId) : [...list, itemId];');
    L.push('    await db.insert(appSettings).values({ key, value: { items: next } }).onConflictDoUpdate({ target: appSettings.key, set: { value: { items: next }, updatedAt: new Date() } });');
    L.push('    return NextResponse.json({ ok: true, favourited: !has, count: next.length });');
    L.push('  }');
    L.push('');
    s = s.replace(anc, L.join(" ") + anc);
    log.push("favourites api");
  }
  fs.writeFileSync(f, s);
}

/* 2) PRODUCT MEDIA (6 photos/videos) */
{
  const f = R + "/src/app/MarketplaceSpace/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l = [];
  if (!s.includes("mediaList")) {
    s = s.replace(
      '  const [busy, setBusy] = useState(false);',
      '  const [busy, setBusy] = useState(false);\n  const [mediaList, setMediaList] = useState<string[]>([]);\n  const [mediaUploading, setMediaUploading] = useState(false);',
    );
    l.push("media state");
  }
  if (!s.includes("Add photo")) {
    const anchor = '        <Field label="Product Photo">';
    if (s.includes(anchor)) {
      const L = [];
      L.push('        <Field label="Product photos & videos (up to 6)">');
      L.push('          <div className="space-y-2.5">');
      L.push('            {mediaList.length > 0 ? (');
      L.push('              <div className="flex flex-wrap gap-2">');
      L.push('                {mediaList.map((url, i) => (');
      L.push('                  <div key={url + i} className="relative h-20 w-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">');
      L.push('                    {/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? (');
      L.push('                      <video src={url} className="h-full w-full object-cover" muted />');
      L.push('                    ) : (');
      L.push('                      // eslint-disable-next-line @next/next/no-img-element');
      L.push('                      <img src={url} alt="" className="h-full w-full object-cover" />');
      L.push('                    )}');
      L.push('                    <button type="button" onClick={() => setMediaList((m) => m.filter((_, idx) => idx !== i))} aria-label="Remove" className="absolute right-0.5 top-0.5 grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-slate-900/80 text-white active:scale-90">✕</button>');
      L.push('                  </div>');
      L.push('                ))}');
      L.push('              </div>');
      L.push('            ) : null}');
      L.push('            {mediaList.length < 6 ? (');
      L.push('              <div className="flex flex-wrap gap-2">');
      L.push('                <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-[12px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">');
      L.push('                  {mediaUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}');
      L.push('                  {mediaUploading ? "Uploading…" : "Add photo"}');
      L.push('                  <input type="file" accept="image/*" className="hidden" disabled={mediaUploading}');
      L.push('                    onChange={async (e) => {');
      L.push('                      const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;');
      L.push('                      setMediaUploading(true);');
      L.push('                      try {');
      L.push('                        const { compressBeforeUpload } = await import("@/lib/compress");');
      L.push('                        const { file: toSend } = await compressBeforeUpload(file);');
      L.push('                        const fd = new FormData(); fd.append("file", toSend);');
      L.push('                        const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());');
      L.push('                        if (!up.url) throw new Error(up.error || "Upload failed");');
      L.push('                        setMediaList((m) => [...m, up.url].slice(0, 6));');
      L.push('                        notify.success("Photo added ✓");');
      L.push('                      } catch (err) { notify.error((err as Error).message); } finally { setMediaUploading(false); }');
      L.push('                    }} />');
      L.push('                </label>');
      L.push('                <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-[12px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">');
      L.push('                  {mediaUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <VideoIcon className="h-4 w-4" />}');
      L.push('                  {mediaUploading ? "Uploading…" : "Add video"}');
      L.push('                  <input type="file" accept="video/*" className="hidden" disabled={mediaUploading}');
      L.push('                    onChange={async (e) => {');
      L.push('                      const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;');
      L.push('                      setMediaUploading(true);');
      L.push('                      try {');
      L.push('                        const { compressBeforeUpload } = await import("@/lib/compress");');
      L.push('                        const { file: toSend } = await compressBeforeUpload(file);');
      L.push('                        const fd = new FormData(); fd.append("file", toSend);');
      L.push('                        const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());');
      L.push('                        if (!up.url) throw new Error(up.error || "Upload failed");');
      L.push('                        setMediaList((m) => [...m, up.url].slice(0, 6));');
      L.push('                        notify.success("Video added ✓");');
      L.push('                      } catch (err) { notify.error((err as Error).message); } finally { setMediaUploading(false); }');
      L.push('                    }} />');
      L.push('                </label>');
      L.push('              </div>');
      L.push('            ) : null}');
      L.push('            <p className="text-[10.5px] text-slate-400">Buyers see all of these in a gallery on the product page.</p>');
      L.push('          </div>');
      L.push('        </Field>');
      L.push('');
      s = s.replace(anchor, L.join("\n") + anchor);
      l.push("media picker");
    } else l.push("media anchor shifted");
  }
  if (!s.includes("images: mediaList")) {
    s = s.replace(
      'images: form.image ? [form.image] : ["/images/still-market.jpg"],',
      'images: mediaList.length ? mediaList : (form.image ? [form.image] : ["/images/still-market.jpg"]),',
    );
    l.push("submit mediaList");
  }
  s = s.replace(/notify\.success\("Product added to your shop!"\);/, 'notify.success("Product added to your shop!");\n                setMediaList([]);');
  l.push("reset");
  if (!/\bLoader2\b/.test(s.split("\n").find((x) => x.includes('from "lucide-react"')) || "")) {
    s = s.replace(/} from "lucide-react";/, "  Loader2,\n  Image as ImageIcon,\n  Video as VideoIcon,\n} from \"lucide-react\";");
    l.push("icons");
  }
  fs.writeFileSync(f, s);
  log.push("productMedia(" + l.join(",") + ")");
}

/* 3) ADMIN verified stores + earnings split */
{
  const f = R + "/src/app/api/admin/route.ts";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('action === "verified_stores"')) {
    const anc = '  if (action === "spaces") {';
    if (!s.includes(anc)) { console.error("MISS admin spaces"); process.exit(3); }
    const L = [];
    L.push('  if (action === "verified_stores") {');
    L.push('    const stores = await db.select().from(marketplaceSpaces).where(eq(marketplaceSpaces.status, "approved")).orderBy(desc(marketplaceSpaces.createdAt));');
    L.push('    const owners = stores.length ? await db.select({ id: users.id, fullName: users.fullName, email: users.email, phone: users.phone, avatarUrl: users.avatarUrl }).from(users).where(inArray(users.id, stores.map((s2) => s2.ownerId))) : [];');
    L.push('    const byId = new Map(owners.map((u) => [u.id, u]));');
    L.push('    const items = await db.select().from(marketplaceItems);');
    L.push('    const payRows = await db.select().from(spaceRentPayments);');
    L.push('    const bankRows = await db.select().from(appSettings).where(like(appSettings.key, "bankinfo:%"));');
    L.push('    const bankMap = new Map(bankRows.map((b) => [b.key, b.value as Record<string, string> | undefined]));');
    L.push('    const earnRows = await db.select().from(appSettings).where(like(appSettings.key, "earnings:%"));');
    L.push('    const list = stores.map((s2) => {');
    L.push('      const ownItems = items.filter((i) => i.sellerId === s2.ownerId);');
    L.push('      const paid = ownItems.filter((i) => i.paymentStatus === "paid");');
    L.push('      const gross = paid.reduce((sum, i) => sum + Number(i.price || 0), 0);');
    L.push('      const platformCut = Math.round(gross * 0.1);');
    L.push('      const bank = bankMap.get("bankinfo:" + s2.ownerId) || {};');
    L.push('      return {');
    L.push('        id: s2.id, ownerId: s2.ownerId, spaceName: s2.spaceName, fullName: s2.fullName,');
    L.push('        email: s2.email, phone: s2.phone, shopAddress: s2.shopAddress, country: s2.country,');
    L.push('        passportPhotoUrl: s2.passportPhotoUrl, validIdUrl: s2.validIdUrl,');
    L.push('        approvedAt: s2.approvedAt, expiryDate: s2.expiryDate, rentMonths: s2.rentMonths,');
    L.push('        amountUsd: s2.amountUsd, amountDisplay: s2.amountDisplay,');
    L.push('        followersCount: s2.followerCount, salesCount: s2.salesCount,');
    L.push('        listingsCount: ownItems.length, paidCount: paid.length,');
    L.push('        grossUsd: gross, platformCutUsd: platformCut, storeEarningsUsd: gross - platformCut,');
    L.push('        ownerEmail: byId.get(s2.ownerId)?.email || "",');
    L.push('        bankName: bank.bank_name || "", accountNumber: bank.account_number || "", accountName: bank.account_name || "",');
    L.push('        rentPaid: payRows.filter((p) => p.spaceId === s2.id).length,');
    L.push('      };');
    L.push('    });');
    L.push('    const totals = { stores: list.length, grossUsd: list.reduce((n, s2) => n + s2.grossUsd, 0), platformCutUsd: list.reduce((n, s2) => n + s2.platformCutUsd, 0), storeEarningsUsd: list.reduce((n, s2) => n + s2.storeEarningsUsd, 0), orders: earnRows.length };');
    L.push('    return NextResponse.json({ ok: true, stores: list, totals });');
    L.push('  }');
    L.push('');
    s = s.replace(anc, L.join(" ") + anc);
    log.push("verified_stores api");
  }
  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(/(import \{[^}]*\} from "@\/db\/schema";)/, (m) => (m.includes("appSettings") ? m : m.replace("}", ", appSettings }")));
    log.push("admin appSettings import");
  }
  fs.writeFileSync(f, s);
}

/* 4) SELLER BANK INFO + ADMIN↔STORE messaging */
{
  const f = R + "/src/app/api/spaces/route.ts";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('action === "save_bank"')) {
    const anc = '  if (action === "follow") {';
    if (!s.includes(anc)) { console.error("MISS follow anchor"); process.exit(4); }
    const L = [];
    L.push('  if (action === "save_bank") {');
    L.push('    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });');
    L.push('    const b = body as Record<string, string>;');
    L.push('    const value = { bank_name: String(b.bank_name || "").slice(0, 120), account_number: String(b.account_number || "").slice(0, 40), account_name: String(b.account_name || "").slice(0, 120) };');
    L.push('    await db.insert(appSettings).values({ key: "bankinfo:" + me.id, value }).onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date() } });');
    L.push('    return NextResponse.json({ ok: true, bank: value });');
    L.push('  }');
    L.push('');
    L.push('  if (action === "get_bank") {');
    L.push('    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });');
    L.push('    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "bankinfo:" + me.id)).limit(1);');
    L.push('    return NextResponse.json({ ok: true, bank: (row?.value as Record<string, string> | undefined) || {} });');
    L.push('  }');
    L.push('');
    L.push('  if (action === "store_message") {');
    L.push('    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });');
    L.push('    const b = body as Record<string, unknown>;');
    L.push('    const toOwnerId = Number(b.owner_id) || me.id;');
    L.push('    const text = String(b.content || "").trim().slice(0, 600);');
    L.push('    if (!text) return NextResponse.json({ error: "Write a message first." }, { status: 400 });');
    L.push('    const [space] = await db.select().from(marketplaceSpaces).where(eq(marketplaceSpaces.ownerId, toOwnerId)).limit(1);');
    L.push('    if (!space) return NextResponse.json({ error: "Store not found" }, { status: 404 });');
    L.push('    const isAdmin = me.role === "admin";');
    L.push('    if (!isAdmin && toOwnerId !== me.id) return NextResponse.json({ error: "Not allowed" }, { status: 403 });');
    L.push('    await db.insert(notifications).values({');
    L.push('      userId: isAdmin ? space.ownerId : me.id,');
    L.push('      type: "admin_broadcast",');
    L.push('      fromUserName: isAdmin ? "Finetroubles Support" : space.spaceName,');
    L.push('      fromUserAvatar: "",');
    L.push('      content: (isAdmin ? "Support reply about your store: " : "Store owner message: ") + text,');
    L.push('      actionUrl: "/Messages",');
    L.push('    });');
    L.push('    return NextResponse.json({ ok: true });');
    L.push('  }');
    L.push('');
    s = s.replace(anc, L.join(" ") + anc);
    log.push("bank + store messaging api");
  }
  fs.writeFileSync(f, s);
}

/* 5) CHECKOUT: seller notify on admin confirm + per-store earnings + report */
{
  const f = R + "/src/app/api/market/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const l = [];
  if (!s.includes("storeEarnings")) {
    const old = '      if (next === "paid") {\n        await db\n          .update(marketplaceSpaces)\n          .set({ salesCount: sql`${marketplaceSpaces.salesCount} + 1` })\n          .where(eq(marketplaceSpaces.ownerId, item.sellerId));\n      }';
    if (s.includes(old)) {
      const L = [];
      L.push('      if (next === "paid") {');
      L.push('        await db');
      L.push('          .update(marketplaceSpaces)');
      L.push('          .set({ salesCount: sql`${marketplaceSpaces.salesCount} + 1` })');
      L.push('          .where(eq(marketplaceSpaces.ownerId, item.sellerId));');
      L.push('        const price = Number(item.price || 0);');
      L.push('        const platformCut = Math.round(price * 0.1);');
      L.push('        const storeEarnings = price - platformCut;');
      L.push('        await db.insert(appSettings).values({ key: "earnings:" + item.id, value: { itemId: item.id, sellerId: item.sellerId, buyerId: item.buyerId, gross: price, platformCut, storeEarnings, currency: item.currency, confirmedBy: me.role === "admin" ? "admin" : "seller", at: new Date().toISOString() } }).onConflictDoUpdate({ target: appSettings.key, set: { value: { itemId: item.id, sellerId: item.sellerId, buyerId: item.buyerId, gross: price, platformCut, storeEarnings, currency: item.currency, confirmedBy: me.role === "admin" ? "admin" : "seller", at: new Date().toISOString() }, updatedAt: new Date() } });');
      L.push('        if (item.sellerId !== me.id) {');
      L.push('          await db.insert(notifications).values({ userId: item.sellerId, type: "admin_broadcast", fromUserId: me.id, fromUserName: "Finetroubles Payments", content: `Payment confirmed by Admin for “${item.title}” — ${item.currency} ${storeEarnings} goes to your store account (${item.currency} ${platformCut} platform fee).`, actionUrl: "/MarketplaceSpace?id=" + (item.spaceId || "") });');
      L.push('        }');
      L.push('      }');
      s = s.replace(old, L.join("\n"));
      l.push("seller notify + split");
    } else log.push("payment anchor shifted");
  }
  if (!s.includes('action === "earnings_report"')) {
    const anc = '  if (action === "favourites_get") {';
    if (s.includes(anc)) {
      const L = [];
      L.push('  if (action === "earnings_report") {');
      L.push('    if (!me || me.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });');
      L.push('    const rows = await db.select().from(appSettings).where(like(appSettings.key, "earnings:%"));');
      L.push('    const list = rows.map((r) => r.value as Record<string, unknown>);');
      L.push('    const perStore = new Map<number, { sellerId: number; gross: number; platformCut: number; storeEarnings: number; orders: number }>();');
      L.push('    list.forEach((e) => {');
      L.push('      const sid = Number(e.sellerId);');
      L.push('      const cur = perStore.get(sid) || { sellerId: sid, gross: 0, platformCut: 0, storeEarnings: 0, orders: 0 };');
      L.push('      cur.gross += Number(e.gross || 0); cur.platformCut += Number(e.platformCut || 0);');
      L.push('      cur.storeEarnings += Number(e.storeEarnings || 0); cur.orders += 1;');
      L.push('      perStore.set(sid, cur);');
      L.push('    });');
      L.push('    return NextResponse.json({ ok: true, entries: list, perStore: [...perStore.values()], totals: { gross: list.reduce((n, e) => n + Number(e.gross || 0), 0), platformCut: list.reduce((n, e) => n + Number(e.platformCut || 0), 0), storeEarnings: list.reduce((n, e) => n + Number(e.storeEarnings || 0), 0), orders: list.length } });');
      L.push('  }');
      L.push('');
      s = s.replace(anc, L.join(" ") + anc);
      l.push("earnings report");
    }
  }
  /* Newsfeed mirror on new product */
  if (!s.includes("Newsfeed mirror")) {
    const anchor = "    // Stock metadata (in stock + quantity left)";
    if (s.includes(anchor)) {
      const L = [];
      L.push("    // Newsfeed mirror: every new product also lands in the feed for all members.");
      L.push("    await db.insert(posts).values({");
      L.push("      authorId: me.id, authorName: me.fullName, authorAvatar: me.avatarUrl || \"\", authorVerified: me.isVerified,");
      L.push("      content: `🛍️ New in my store: ${row.title} — ${row.currency} ${row.price}. Open the Marketplace to buy! #marketplace #forsale`,");
      L.push("      mediaUrls: (row.images as string[]) || [],");
      L.push("      mediaType: (row.images as string[])?.length ? \"image\" : \"none\",");
      L.push("      tags: [\"marketplace\", \"forsale\"],");
      L.push("    });");
      L.push("");
      s = s.replace(anchor, L.join("\n") + anchor);
      l.push("newsfeed mirror");
    } else log.push("mirror anchor shifted");
  }
  if (!/like\b/.test(s.split("\n").find((x) => x.includes('from "drizzle-orm"')) || "")) {
    s = s.replace('import { and, desc, eq, inArray, sql }', 'import { and, desc, eq, inArray, like, sql }');
  }
  fs.writeFileSync(f, s);
  log.push("checkout(" + l.join(",") + ")");
}

console.log("BATCH A PATCHED:", log.join(" | "));
