import fs from "node:fs";
import path from "node:path";

const R = "/tmp/orig";
const SRC = "/app/deliverables/deploy";
const log = [];
const must = (c, m) => { if (!c) { console.error("MISS:", m); process.exit(2); } };
const copy = (from, to) => {
  const dest = path.join(R, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(SRC, from), dest);
};

const STORE_PHOTO_CONTROL = String.raw`
function StorePhotoControl({ creds }: { creds: Creds }) {
  const [spaces, setSpaces] = useState<{ id: number; ownerId: number; spaceName: string; fullName: string; passportPhotoUrl: string; status: string }[]>([]);
  const [photos, setPhotos] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const d = await api<{ spaces: typeof spaces }>("/api/admin?action=spaces&" + q(creds));
      setSpaces(d.spaces || []);
    } catch {}
    setLoading(false);
  }, [creds.admin_user, creds.admin_password]);

  useEffect(() => { void load(); }, [load]);

  const save = async (ownerId: number) => {
    setBusy(ownerId);
    try {
      await api("/api/spaces?action=update_photo", { method: "POST", body: JSON.stringify({ owner_id: ownerId, photo_url: photos[ownerId] || "" }) });
      notify.success("Store photo updated for the seller ✓");
      await load();
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="card mt-4 p-5">
      <SectionLabel>Store photos — admin control</SectionLabel>
      <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
        Change any seller's Marketplace store photo. The seller is notified automatically and their storefront updates instantly.
      </p>
      {loading ? (
        <div className="mt-4"><SkeletonList rows={2} /></div>
      ) : spaces.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-[12px] text-slate-500 dark:bg-slate-800 dark:text-slate-300">No marketplace spaces yet.</p>
      ) : (
        <div className="mt-4 space-y-4">
          {spaces.map((sp) => (
            <div key={sp.id} className="rounded-2xl border border-slate-100 p-3.5 dark:border-slate-800">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] font-bold text-slate-900 dark:text-white">{sp.spaceName}</p>
                  <p className="text-[10.5px] text-slate-400">Owner: {sp.fullName} · {sp.status}</p>
                </div>
                {photos[sp.ownerId] && photos[sp.ownerId] !== sp.passportPhotoUrl ? (
                  <Button size="sm" variant="green" loading={busy === sp.ownerId} onClick={() => void save(sp.ownerId)}>
                    <Check className="h-3.5 w-3.5" /> Save photo
                  </Button>
                ) : null}
              </div>
              <StorePhotoEditor
                value={photos[sp.ownerId] ?? sp.passportPhotoUrl ?? ""}
                onChange={(url) => setPhotos((p) => ({ ...p, [sp.ownerId]: url }))}
                size={72}
                label={"Store photo for " + sp.spaceName}
                isAdmin
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
`;




/* ===== staged files ===== */
copy("MarketplaceExperience.tsx", "src/app/Marketplace/MarketplaceExperience.tsx");
copy("PaymentAccordion.tsx", "src/components/payments/PaymentAccordion.tsx");
copy("ChatHeads.tsx", "src/components/ChatHeads.tsx");
copy("MemberSearchPanel.tsx", "src/components/MemberSearchPanel.tsx");
copy("PresenceBar.tsx", "src/components/PresenceBar.tsx");
copy("StorePhotoEditor.tsx", "src/components/StorePhotoEditor.tsx");
copy("compress.ts", "src/lib/compress.ts");
copy("FlowyWidget.tsx", "src/components/flowy/FlowyWidget.tsx");
copy("flowyBrain.ts", "src/lib/flowy/flowyBrain.ts");
copy("flowy-voice-route.ts", "src/app/api/flowy/voice/route.ts");
log.push("staged files copied");

/* ===== Marketplace route swap ===== */
{
  const f = path.join(R, "src/app/Marketplace/page.tsx");
  const orig = fs.readFileSync(f, "utf8");
  if (!orig.includes("MarketplaceExperience")) {
    fs.writeFileSync(path.join(R, "src/app/Marketplace/OriginalMarketplacePage.tsx"), orig);
    fs.writeFileSync(f, `"use client";

// Rebuilt Marketplace experience (published into the main app).
import { AppShell } from "@/components/AppShell";
import { MarketplaceExperience } from "./MarketplaceExperience";

export * from "./OriginalMarketplacePage";

export default function MarketplaceRoutePage() {
  return (
    <AppShell active="marketplace">
      <div className="mx-auto w-full max-w-[1040px]">
        <MarketplaceExperience />
      </div>
    </AppShell>
  );
}
`);
    log.push("marketplace swapped");
  } else log.push("marketplace ok");
}

/* ===== SPACES API: store photo update (seller + admin) ===== */
{
  const f = path.join(R, "src/app/api/spaces/route.ts");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('action === "update_photo"')) {
    const anchor = '  if (action === "follow") {';
    must(s.includes(anchor), "spaces follow anchor");
    const add = [
      '  if (action === "update_photo") {',
      '    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });',
      '    const body2 = body as Record<string, unknown>;',
      '    const photoUrl = String(body2.photo_url || "").trim();',
      '    const spaceName = body2.space_name === undefined ? undefined : String(body2.space_name).trim();',
      '    const targetOwnerId = body2.owner_id !== undefined ? Number(body2.owner_id) : me.id;',
      '    const [row] = await db.select().from(marketplaceSpaces).where(eq(marketplaceSpaces.ownerId, targetOwnerId)).limit(1);',
      '    if (!row) return NextResponse.json({ error: "Marketplace space not found" }, { status: 404 });',
      '',
      '    // Permission: sellers update their own store; admins can update any store.',
      '    const isAdminOwner = me.role === "admin";',
      '    if (row.ownerId !== me.id && !isAdminOwner) {',
      '      return NextResponse.json({ error: "You can only edit your own store photo." }, { status: 403 });',
      '    }',
      '',
      '    const patch: Record<string, unknown> = { updatedAt: new Date() };',
      '    if (photoUrl) patch.passportPhotoUrl = photoUrl;',
      '    if (spaceName) patch.spaceName = spaceName.slice(0, 160);',
      '    const [updated] = await db.update(marketplaceSpaces).set(patch).where(eq(marketplaceSpaces.id, row.id)).returning();',
      '',
      '    // Mirror the photo onto the owner profile so every surface matches.',
      '    if (photoUrl) {',
      '      await db.update(users).set({ avatarUrl: photoUrl }).where(eq(users.id, row.ownerId));',
      '    }',
      '',
      '    // Notify the owner when an admin made the change.',
      '    if (isAdminOwner && row.ownerId !== me.id) {',
      '      await db.insert(notifications).values({',
      '        userId: row.ownerId,',
      '        type: "admin_broadcast",',
      '        fromUserName: "Finetroubles Marketplace",',
      '        content: "Your store photo was updated by the Finetroubles team.",',
      '        actionUrl: "/MarketplaceSpace?id=" + row.id,',
      '      });',
      '    }',
      '',
      '    return NextResponse.json({ ok: true, space: updated });',
      '  }',
      '',
    ].join(" ");
    s = s.replace(anchor, add + anchor);
    log.push("spaces update_photo API");
  } else log.push("spaces photo ok");
  fs.writeFileSync(f, s);
}

/* ===== chat API: avatars, presence, buzz, seen, 2-way block ===== */
{
  const f = path.join(R, "src/app/api/chat/route.ts");
  let s = fs.readFileSync(f, "utf8");
  const l2 = [];
  const convA = '  if (action === "conversations") {\n    const rows = await db.select().from(conversations).where(sql`${conversations.participants} @> ${JSON.stringify([me.id])}`).orderBy(desc(conversations.lastMessageTime)).limit(40);\n    return NextResponse.json({ conversations: rows });\n  }';
  if (s.includes(convA) && !s.includes("participantsInfo")) {
    s = s.replace(convA, [
      '  if (action === "conversations") {',
      '    const rows = await db.select().from(conversations).where(sql`${conversations.participants} @> ${JSON.stringify([me.id])}`).orderBy(desc(conversations.lastMessageTime)).limit(40);',
      '    const ids = [...new Set(rows.flatMap((r) => ((r.participants as number[]) || [])))].filter(Boolean);',
      '    const people = ids.length ? await db.select({ id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl, isOnline: users.isOnline, isVerified: users.isVerified }).from(users).where(inArray(users.id, ids)) : [];',
      '    const byId = new Map(people.map((u) => [u.id, u]));',
      '    const conversationsOut = rows.map((r) => {',
      '      const parts = ((r.participants as number[]) || []).filter(Boolean);',
      '      return { ...r,',
      '        participantNames: parts.map((i) => byId.get(i)?.fullName || "Member"),',
      '        participantAvatars: parts.map((i) => byId.get(i)?.avatarUrl || ""),',
      '        participantsInfo: parts.map((i) => ({ id: i, fullName: byId.get(i)?.fullName || "Member", avatarUrl: byId.get(i)?.avatarUrl || "", isOnline: Boolean(byId.get(i)?.isOnline), isVerified: Boolean(byId.get(i)?.isVerified) })),',
      '      };',
      '    });',
      '    return NextResponse.json({ conversations: conversationsOut });',
      '  }',
    ].join("\n"));
    l2.push("conv avatars");
  }
  const msgA = '  if (action === "messages") {\n    const id = Number(p.get("id"));\n    const rows = await db.select().from(messages).where(eq(messages.conversationId, id)).orderBy(messages.createdAt).limit(200);\n    await db.update(messages).set({ isRead: true, seenAt: new Date() }).where(and(eq(messages.conversationId, id), sql`${messages.senderId} <> ${me.id}`));\n    return NextResponse.json({ messages: rows });\n  }';
  if (s.includes(msgA) && !s.includes("senderAvatarResolved")) {
    s = s.replace(msgA, [
      '  if (action === "messages") {',
      '    const id = Number(p.get("id"));',
      '    const rows = await db.select().from(messages).where(eq(messages.conversationId, id)).orderBy(messages.createdAt).limit(200);',
      '    await db.update(messages).set({ isRead: true, seenAt: new Date() }).where(and(eq(messages.conversationId, id), sql`${messages.senderId} <> ${me.id}`));',
      '    const senderIds = [...new Set(rows.map((r) => r.senderId))].filter(Boolean);',
      '    const people = senderIds.length ? await db.select({ id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl, isVerified: users.isVerified }).from(users).where(inArray(users.id, senderIds)) : [];',
      '    const byId = new Map(people.map((u) => [u.id, u]));',
      '    const messagesOut = rows.map((r) => ({ ...r, senderAvatarResolved: true,',
      '      senderName: byId.get(r.senderId)?.fullName || r.senderName,',
      '      senderAvatar: byId.get(r.senderId)?.avatarUrl || r.senderAvatar || "",',
      '      senderVerified: Boolean(byId.get(r.senderId)?.isVerified) }));',
      '    return NextResponse.json({ messages: messagesOut });',
      '  }',
    ].join("\n"));
    l2.push("msg avatars");
  }
  if (!s.includes('action === "presence_get"')) {
    const anc = '  if (action === "online") {';
    if (s.includes(anc)) {
      s = s.replace(anc, '  if (action === "presence_get") {\n    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, `presence:${me.id}`)).limit(1);\n    const value = (row?.value as { status?: string } | undefined)?.status;\n    return NextResponse.json({ status: value || "available" });\n  }\n\n' + anc);
      l2.push("presence_get");
    }
  }
  if (!s.includes("either direction")) {
    const bl = '    const blocked = await db\n      .select()\n      .from(connections)\n      .where(and(eq(connections.userId, other), eq(connections.targetUserId, me.id), eq(connections.connectionType, "blocked")));\n    if (blocked.length) return NextResponse.json({ error: "You cannot message this member.", status: 403 });';
    if (s.includes(bl)) {
      s = s.replace(bl, '    // Blocking works in EITHER direction: if either member blocked the other, chat is not allowed.\n    const eitherBlocked = await db\n      .select()\n      .from(connections)\n      .where(\n        and(\n          eq(connections.connectionType, "blocked"),\n          or(\n            and(eq(connections.userId, other), eq(connections.targetUserId, me.id)),\n            and(eq(connections.userId, me.id), eq(connections.targetUserId, other)),\n          ),\n        ),\n      );\n    if (eitherBlocked.length) return NextResponse.json({ error: "You cannot message this member.", status: 403 });');
      l2.push("2-way block");
    }
  }
  if (!s.includes('action === "buzz"')) {
    const anc2 = '  if (action === "clear") {';
    if (s.includes(anc2)) {
      const add = [
        '  if (action === "buzz") {',
        '    const conversationId = Number(body.conversation_id);',
        '    const [conv] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);',
        '    if (!conv) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });',
        '    const [row] = await db.insert(messages).values({ conversationId, senderId: me.id, senderName: me.fullName, senderAvatar: me.avatarUrl || "", senderVerified: me.isVerified, content: "📣 Buzz!", mediaType: "buzz" }).returning();',
        '    await db.update(conversations).set({ lastMessage: "📣 sent a Buzz", lastMessageTime: new Date() }).where(eq(conversations.id, conversationId));',
        '    const others = ((conv.participants as number[]) || []).filter((id) => id !== me.id);',
        '    if (others.length) {',
        '      await db.insert(notifications).values(others.map((uid) => ({ userId: uid, type: "message", fromUserId: me.id, fromUserName: me.fullName, fromUserAvatar: me.avatarUrl || "", content: "sent you a Buzz 📣", actionUrl: `/Messages?id=${conversationId}` })));',
        '    }',
        '    return NextResponse.json({ message: row });',
        '  }',
        '',
        '  if (action === "seen") {',
        '    const conversationId = Number(body.conversation_id);',
        '    await db.update(messages).set({ isRead: true, seenAt: new Date() }).where(and(eq(messages.conversationId, conversationId), sql`${messages.senderId} <> ${me.id}`));',
        '    return NextResponse.json({ ok: true });',
        '  }',
        '',
        '  if (action === "presence_set") {',
        '    const status = String(body.status || "available");',
        '    const allowed = ["available", "busy", "away", "invisible"];',
        '    if (!allowed.includes(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });',
        '    await db.insert(appSettings).values({ key: `presence:${me.id}`, value: { status } }).onConflictDoUpdate({ target: appSettings.key, set: { value: { status } } });',
        '    return NextResponse.json({ ok: true, status });',
        '  }',
        '',
      ].join(" ");
      s = s.replace(anc2, add + anc2);
      l2.push("buzz/seen/presence");
    }
  }
  if (!/import \{[^}]*inArray/.test(s)) s = s.replace("import { and,", "import { and, inArray,");
  if (!/import \{[^}]*\bor\b/.test(s)) s = s.replace("import { and,", "import { and, or,");
  s = s.replace('import { conversations, messages, users, notifications, connections, profiles } from "@/db/schema";', 'import { conversations, messages, users, notifications, connections, profiles, appSettings } from "@/db/schema";');
  fs.writeFileSync(f, s);
  log.push("chat(" + l2.join(",") + ")");
}

/* ===== bot API: flowy voice ===== */
{
  const f = path.join(R, "src/app/api/bot/route.ts");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('action === "flowy_voice_get"')) {
    const anc = '  if (action === "status") {';
    must(s.includes(anc), "bot status anchor");
    s = s.replace(anc, '  if (action === "flowy_voice_get") {\n    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "flowy_voice")).limit(1);\n    const value = row?.value as { clips?: { id: string; label: string; url: string; keywords: string[] }[]; enabled?: boolean } | undefined;\n    return NextResponse.json({ clips: value?.clips || [], enabled: value?.enabled !== false });\n  }\n\n' + anc);
    log.push("bot voice get");
  }
  if (!s.includes('action === "flowy_voice_save"')) {
    const anc = '  if (action === "persona_save") {';
    must(s.includes(anc), "bot persona anchor");
    s = s.replace(anc, '  if (action === "flowy_voice_save") {\n    if (staff.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });\n    const clips = (body.clips as { id: string; label: string; url: string; keywords: string[] }[]) || [];\n    const enabled = body.enabled !== false;\n    await db.insert(appSettings).values({ key: "flowy_voice", value: { clips, enabled } }).onConflictDoUpdate({ target: appSettings.key, set: { value: { clips, enabled } } });\n    return NextResponse.json({ ok: true, clips, enabled });\n  }\n\n' + anc);
    log.push("bot voice save");
  }
  fs.writeFileSync(f, s);
}

/* ===== providers: Flowy + ChatHeads ===== */
{
  const f = path.join(R, "src/lib/providers.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (s.includes("<VanessaWidget />")) {
    s = s.replace('import VanessaWidget from "@/components/VanessaWidget";', 'import { FlowyWidget } from "@/components/flowy/FlowyWidget";\nimport ChatHeads from "@/components/ChatHeads";');
    s = s.replace("<VanessaWidget />", "<FlowyWidget />\n        <ChatHeads />");
    fs.writeFileSync(f, s);
    log.push("providers");
  } else log.push("providers ok");
}

/* ===== themes ===== */
let th = fs.readFileSync(path.join(R, "src/lib/themes.ts"), "utf8");
if (!th.includes('"sunset_amber"')) {
  th = th.replace('  | "lavender_sky";', '  | "lavender_sky"\n  | "deep_navy"\n  | "sunset_amber"\n  | "ocean_teal"\n  | "forest_fresh"\n  | "royal_plum";');
  const tail = '  },\n];\n\nexport const DEFAULT_THEME = THEME_PRESETS[0];';
  must(th.includes(tail), "themes tail");
  const add = [
    '  },',
    '  { key: "deep_navy", name: "Deep Navy Borders", description: "Crisp white cards with rich deep-navy borders and a navy header rule.", bg: "#f5f7fb", canvasGradient: "linear-gradient(180deg, #f6f8fc 0%, #ffffff 55%, #eef3fb 100%)", card: "#ffffff", border: "#13294b", ink: "#0f2447", muted: "#52627c", brand: "#13294b", brandHover: "#0b1c36", brandText: "#ffffff", tint: "#eaf1fa", accent: "#f472b6", donateGradient: "linear-gradient(135deg, #eef3fb 0%, #e2e8f0 55%, #fdf2f8 100%)", donateText: "#0f2447", donateBadgeBg: "#13294b", donateBadgeText: "#ffffff", donateBorder: "#13294b" },',
    '  { key: "sunset_amber", name: "Sunset Amber & Cocoa", description: "Warm sunset oranges with cocoa ink and a soft amber glow.", bg: "#fff8f2", canvasGradient: "linear-gradient(180deg, #fff9f4 0%, #ffffff 55%, #fff1e6 100%)", card: "#ffffff", border: "#f0dcc8", ink: "#3b2412", muted: "#7c6553", brand: "#b45309", brandHover: "#92400e", brandText: "#ffffff", tint: "#fef3e7", accent: "#f59e0b", donateGradient: "linear-gradient(135deg, #fff1e6 0%, #fde8cf 55%, #ffe9d6 100%)", donateText: "#3b2412", donateBadgeBg: "#b45309", donateBadgeText: "#ffffff", donateBorder: "#f0c9a0" },',
    '  { key: "ocean_teal", name: "Ocean Teal & Mist", description: "Deep teal borders and accents on a misty sea-white canvas.", bg: "#f2fafb", canvasGradient: "linear-gradient(180deg, #f4fbfc 0%, #ffffff 55%, #e8f6f8 100%)", card: "#ffffff", border: "#d3ecef", ink: "#0d2f33", muted: "#52767c", brand: "#0f766e", brandHover: "#115e59", brandText: "#ffffff", tint: "#e6f6f7", accent: "#22d3ee", donateGradient: "linear-gradient(135deg, #e6f6f7 0%, #d3f0f2 55%, #e8f6f8 100%)", donateText: "#0d2f33", donateBadgeBg: "#0f766e", donateBadgeText: "#ffffff", donateBorder: "#a9e2e6" },',
    '  { key: "forest_fresh", name: "Forest Fresh & Cream", description: "Rich forest-green borders with cream cards and a leafy feel.", bg: "#f6fbf4", canvasGradient: "linear-gradient(180deg, #f7fcf5 0%, #ffffff 55%, #eef7ec 100%)", card: "#ffffff", border: "#dcecd6", ink: "#17301b", muted: "#57755c", brand: "#15803d", brandHover: "#166534", brandText: "#ffffff", tint: "#e9f7ec", accent: "#84cc16", donateGradient: "linear-gradient(135deg, #e9f7ec 0%, #dcf2e2 55%, #eef7ec 100%)", donateText: "#17301b", donateBadgeBg: "#15803d", donateBadgeText: "#ffffff", donateBorder: "#bfe3c8" },',
    '  { key: "royal_plum", name: "Royal Plum & Gold", description: "Regal plum-purple with champagne-gold accents on soft lilac.", bg: "#faf7ff", canvasGradient: "linear-gradient(180deg, #fbf8ff 0%, #ffffff 55%, #f3ecff 100%)", card: "#ffffff", border: "#e6dbfa", ink: "#241333", muted: "#6b5878", brand: "#6d28d9", brandHover: "#5b21b6", brandText: "#ffffff", tint: "#f1eaff", accent: "#d97706", donateGradient: "linear-gradient(135deg, #f1eaff 0%, #e6dbfa 55%, #f7f0e2 100%)", donateText: "#241333", donateBadgeBg: "#6d28d9", donateBadgeText: "#ffffff", donateBorder: "#d4c5f7" },',
    '];',
    '',
    'export const NAVY_THEME = THEME_PRESETS.find((t) => t.key === "deep_navy") || THEME_PRESETS[0];',
    'export const DEFAULT_THEME = NAVY_THEME;',
  ].join("\n");
  th = th.replace(tail, add);
  fs.writeFileSync(path.join(R, "src/lib/themes.ts"), th);
  log.push("themes");
} else log.push("themes ok");

/* ===== ui.tsx: compression + modal dvh ===== */
{
  const f = path.join(R, "src/components/ui.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("compressBeforeUpload")) {
    s = s.replace("import { toast", 'import { compressBeforeUpload, formatBytes } from "@/lib/compress";\nimport { toast');
    const oldU = '      const fd = new FormData();\n      fd.append("file", file);\n      const res = await fetch("/api/upload", { method: "POST", body: fd });\n      const data = await res.json();\n      if (!res.ok) throw new Error(data.error || "Upload failed");\n      onChange(data.url);\n      toast.success("Uploaded from your device!");';
    must(s.includes(oldU), "ui upload block");
    const pre = '      toast.info("Optimising media for a fast, high-quality upload…");\n      const { file: toSend, compressedSize, originalSize, skipped } = await compressBeforeUpload(file);\n      if (!skipped && compressedSize < originalSize) toast.success("Compressed " + formatBytes(originalSize) + " → " + formatBytes(compressedSize));\n';
    s = s.replace(oldU, pre + '      const fd = new FormData();\n      fd.append("file", toSend);\n      const res = await fetch("/api/upload", { method: "POST", body: fd });\n      const data = await res.json();\n      if (!res.ok) throw new Error(data.error || "Upload failed");\n      onChange(data.url);\n      toast.success("Uploaded from your device!");');
    log.push("compression");
  } else log.push("compression ok");
  if (s.includes('style={{ maxHeight: "92vh", overflowY: "auto" }}')) {
    s = s.replace('style={{ maxHeight: "92vh", overflowY: "auto" }}', 'style={{ maxHeight: "min(92dvh, 94vh)", overflowY: "auto", WebkitOverflowScrolling: "touch" }}');
    log.push("modal");
  } else log.push("modal ok");
  fs.writeFileSync(f, s);
}

/* ===== upload limit 200MB ===== */
{
  const f = path.join(R, "src/app/api/upload/route.ts");
  let s = fs.readFileSync(f, "utf8");
  if (s.includes("10 * 1024 * 1024")) {
    s = s.replace("if (file.size > 10 * 1024 * 1024) {", "if (file.size > 200 * 1024 * 1024) {")
         .replace("File must be smaller than 10MB", "File must be smaller than 200MB");
    fs.writeFileSync(f, s);
    log.push("upload200");
  } else log.push("upload ok");
}

/* ===== social API: delete_notification ===== */
{
  const f = path.join(R, "src/app/api/social/route.ts");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('action === "delete_notification"')) {
    const anchor = '  if (action === "clear_notifications") {';
    if (s.includes(anchor)) {
      s = s.replace(anchor, '  if (action === "delete_notification") {\n    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });\n    const id = Number((body as Record<string, unknown>).id);\n    if (!id) return NextResponse.json({ error: "Notification id is required" }, { status: 400 });\n    await db.delete(notifications).where(and(eq(notifications.id, id), eq(notifications.userId, me.id)));\n    return NextResponse.json({ ok: true, deleted: id });\n  }\n\n' + anchor);
      fs.writeFileSync(f, s);
      log.push("deleteApi");
    }
  } else log.push("deleteApi ok");
}

/* ===== MarketplaceSpace page: professional header + seller/admin photo editor ===== */
{
  const f = path.join(R, "src/app/MarketplaceSpace/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("StorePhotoEditor")) {
    s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport StorePhotoEditor from "@/components/StorePhotoEditor";');
    /* imports */
    if (!s.includes("StorePhotoEditor")) {
      s = s.replace('import { useMe } from "@/lib/hooks";', 'import { useMe } from "@/lib/hooks";\nimport StorePhotoEditor from "@/components/StorePhotoEditor";');
    }
    /* add isAdmin flag near me */
    s = s.replace("  const me = meData?.user;", "  const me = meData?.user;\n  const isAdminOwner = Boolean(meData?.isAdminOwner);");
    /* photo state + save handler after SpaceDetail component state block */
    const stateAnchor = /(\n\s*const \[form, setForm\] = useState\(\{)/;
    if (stateAnchor.test(s)) {
      s = s.replace(stateAnchor, '\n  const [photo, setPhoto] = useState("");\n  const [savingPhoto, setSavingPhoto] = useState(false);\n  useEffect(() => { if (s?.passportPhotoUrl) setPhoto(s.passportPhotoUrl); }, [s?.passportPhotoUrl]);\n  const savePhoto = async () => {\n    if (savingPhoto) return;\n    setSavingPhoto(true);\n    try {\n      await api("/api/spaces?action=update_photo", { method: "POST", body: JSON.stringify({ owner_id: s.ownerId, photo_url: photo }) });\n      notify.success("Store photo updated ✓");\n      detail.refetch();\n    } catch (err) {\n      notify.error((err as Error).message);\n    } finally {\n      setSavingPhoto(false);\n    }\n  };$1');
      log.push("store photo state");
    }
    /* professional hero header: replace the avatar block with editor */
    const heroA = /<Avatar\s+name=\{s\.spaceName\}\s+src=\{s\.passportPhotoUrl \|\| undefined\}\s+size=\{74\}\s+verified=\{s\.status === "approved"\} \/>/;
    if (heroA.test(s)) {
      s = s.replace(heroA, '<StorePhotoEditor\n                        value={photo}\n                        onChange={setPhoto}\n                        size={84}\n                        label={isOwner || isAdminOwner ? "Store photo — tap the camera to change" : "Store photo"}\n                        isAdmin={isAdminOwner && !isOwner}\n                      />');
      log.push("hero editor");
    }
    /* save button next to Follow for owner/admin */
    const btnA = /(\{\s*isOwner \? \()/;
    if (s.includes("savePhoto") && btnA.test(s)) {
      s = s.replace(btnA, '{(isOwner || isAdminOwner) && photo !== (s.passportPhotoUrl || "") ? (\n                        <Button size="sm" variant="green" loading={savingPhoto} onClick={() => void savePhoto()}>\n                          <Check className="h-3.5 w-3.5" /> Save photo\n                        </Button>\n                      ) : null}\n                      $1');
      log.push("save button");
    }
    fs.writeFileSync(f, s);
  } else log.push("space page ok");
}

/* ===== messages: imports, emoji groups, labels, receipts, buzz, presence ===== */
{
  const f = path.join(R, "src/app/Messages/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  const l3 = [];
  if (!s.includes("import PresenceBar from")) {
    s = s.replace('import { AppShell } from "@/components/AppShell";', 'import { AppShell } from "@/components/AppShell";\nimport PresenceBar from "@/components/PresenceBar";\nimport MemberSearchPanel from "@/components/MemberSearchPanel";');
    l3.push("imports");
  }
  if (!s.includes("<PresenceBar")) {
    s = s.replace('<AppShell active="messages">', '<AppShell active="messages">\n        <PresenceBar />');
    l3.push("presence");
  }
  if (!s.includes("<MemberSearchPanel")) {
    const anchor = '            <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">\n              <div className="relative">\n                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />';
    if (s.includes(anchor)) {
      s = s.replace(anchor, '            <MemberSearchPanel onStarted={(id: number) => setActive(id)} />\n' + anchor);
      l3.push("search panel");
    } else l3.push("search anchor shifted");
  }
  if (!s.includes("EMOJI_GROUPS")) {
    const m0 = s.match(/const EMOJI = \[[^\]]*\];/);
    must(m0, "EMOJI const");
    s = s.replace(m0[0], [
      'const EMOJI_GROUPS: { name: string; items: string[] }[] = [',
      '  { name: "😀 Smileys", items: ["😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","🥲","😋","😛","😜","🤪","😝","🤗","🤭","🤫","🤔","🤨","😐","😑","🙄","😏","😣","😥","😮","🤐","😪","😴","😌","😔","😕","🥳","🥺","😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","🤢","🤮","🤧","😷","🤒","🤕"] },',
      '  { name: "👍 Gestures", items: ["👍","👎","👌","🤌","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","👇","☝️","👋","🤚","🖐️","✋","🖖","👏","🙌","🤲","🤝","🙏","💪","🦾","✍️","💅","🤳","🫶"] },',
      '  { name: "❤️ Hearts", items: ["❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💟","♥️","💌","🌹"] },',
      '  { name: "🎉 Life", items: ["🔥","⭐","🌟","✨","💫","🎉","🎊","🎈","🎁","🏆","🥇","🎯","🎮","🎧","🎵","🎶","📱","💻","📸","🍕","🍔","🍟","🌮","🍩","☕","🍫","🍿","⚽","🏀","🏈","🚀","✈️","🚗","🌊","🌈","☀️","🌙","⛅","🌧️","❄️","🌸","🌺","🌻","🍀","🌴","🐶","🐱","🦋","🐝"] },',
      '];',
      'const STICKERS = ["🎉","❤️","😂","🔥","👏","🙌","💪","✨","⭐","😍","🥳","💯","🤝","🙏","👍","😎","🤩","🥰","😘","😉","😜","🤗","🤭","🥺","😢","😤","😡","🤯","😳","🥵","😴","🤒","🤕","🤧","🤢","🤠","🤡","👻","💀","👽","🤖","🎃","😺","🙈","🙉","🙊","💘","💝","🌸","🌺","🌻","🌹","🌷","🌼","💐","🌟","💫","🎯","🏆"];',
      'const EMOJI = EMOJI_GROUPS.flatMap((g) => g.items);',
    ].join("\n"));
    l3.push("groups");
    const rx = /\{EMOJI\.map\(\(e\) => \([\s\S]*?\)\)\}/;
    if (rx.test(s)) {
      s = s.replace(rx, [
        '{EMOJI_GROUPS.flatMap((g) => [',
        '                          <div key={g.name} className="w-full pt-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{g.name}</div>,',
        '                          ...g.items.map((e) => (',
        '                            <button key={g.name + e} onClick={() => setText((t) => t + e)} className="rounded-lg px-1.5 py-1 text-[19px] transition hover:bg-slate-100 dark:hover:bg-slate-700" title={e}>',
        '                              {e}',
        '                            </button>',
        '                          )),',
        '])}',
      ].join("\n"));
      l3.push("picker");
    }
    const rx2 = /\{\["🎉", "❤️", "😂", "🔥", "👏", "🙌", "💪", "✨", "⭐", "😍", "🥳", "💯"\]\.map\(\(s\) => \([\s\S]*?\)\)\}/;
    if (rx2.test(s)) {
      s = s.replace(rx2, [
        '{STICKERS.map((s) => (',
        '                          <button',
        '                            key={s}',
        '                            onClick={() => sendSticker(s)}',
        '                            className="grid h-11 w-11 place-items-center rounded-xl bg-slate-50 text-[22px] transition hover:bg-sky-50 hover:ring-2 hover:ring-sky-200 active:scale-90 cursor-pointer dark:bg-slate-700 dark:hover:bg-slate-600"',
        '                            title={"Sticker " + s}',
        '                          >',
        '                            {s}',
        '                          </button>',
        '))}',
      ].join("\n"));
      l3.push("stickers");
    }
  }
  const lbl = '                            {conv?.isGroup && !mine && (\n                              <p className="mb-0.5 text-[10px] font-bold text-sky-600">{m.senderName}</p>\n                            )}\n';
  if (s.includes(lbl)) { s = s.replace(lbl, ""); l3.push("labels removed"); }
  const rrOld = '                              {mine && (m.isRead ? <CheckCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />)}';
  if (s.includes(rrOld)) {
    s = s.replace(rrOld, '                              {mine && (\n                                m.isRead ? (\n                                  <span className="inline-flex items-center gap-0.5 font-bold text-sky-200"><CheckCheck className="h-3 w-3" /> Read</span>\n                                ) : (\n                                  <span className="inline-flex items-center gap-0.5 font-bold"><Check className="h-3 w-3" /> Sent</span>\n                                )\n                              )}');
    l3.push("receipts");
  }
  if (!s.includes("ft-buzz")) {
    s = s.replace('const mine = me && m.senderId === me.id;', 'const mine = me && m.senderId === me.id;\n                      const isBuzz = m.mediaType === "buzz";');
    s = s.replace('className={cx("max-w-[76%] rounded-2xl px-3.5 py-2.5", mine ? "bg-[var(--ft-brand)] text-white"', 'className={cx("max-w-[76%] rounded-2xl px-3.5 py-2.5", isBuzz && "ft-buzz bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/10", mine ? "bg-[var(--ft-brand)] text-white"');
    l3.push("buzz style");
  }
  if (!s.includes("sendBuzz")) {
    s = s.replace('  const [recording, setRecording] = useState(false);', '  const [sendingBuzz, setSendingBuzz] = useState(false);\n  const [recording, setRecording] = useState(false);');
    s = s.replace('  const sendSticker = (emoji: string) => {', '  const sendBuzz = async () => {\n    if (!active || sendingBuzz) return;\n    setSendingBuzz(true);\n    try {\n      await api("/api/chat", { method: "POST", body: JSON.stringify({ action: "buzz", conversation_id: active }) });\n      messages.refetch();\n      conversations.refetch();\n      notify.success("Buzz sent 📣");\n    } catch (err) {\n      notify.error((err as Error).message);\n    } finally {\n      setSendingBuzz(false);\n    }\n  };\n\n  const sendSticker = (emoji: string) => {');
    const emo = '                    <button onClick={() => setEmojiOpen((o) => !o)} className="grid h-10 w-10 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" aria-label="Emoji">';
    if (s.includes(emo)) {
      s = s.replace(emo, '                    <button onClick={sendBuzz} disabled={!active || sendingBuzz} className="grid h-10 w-10 place-items-center rounded-full text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10 disabled:opacity-40 cursor-pointer" aria-label="Send a Buzz" title="Buzz 📣">\n                      📣\n                    </button>\n' + emo);
      l3.push("buzz button");
    }
  }
  fs.writeFileSync(f, s);
  log.push("messages(" + l3.join(",") + ")");
}

/* ===== settings: privacy + chat heads ===== */
{
  const f = path.join(R, "src/app/Settings/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("message_privacy")) {
    s = s.replace(/(privacy_wall_view: p\.privacyWallView \|\| "everyone",)/, '$1\n        message_privacy: p.messagePrivacy || "everyone",');
    s = s.replace(/(\["privacy_wall_view", "Wall visibility", "Who can read what's on your wall\."\],)/, '$1\n                  ["message_privacy", "Who can message me", "Members outside your friends list can only chat if this is Everyone."],');
    log.push("privacy");
  } else log.push("privacy ok");
  const nb = '              <Button className="mt-4" loading={busy} onClick={() => save({ ...notif, notification_sound: sound })}>\n                Save notification settings\n              </Button>';
  if (s.includes(nb) && !s.includes("Floating chat heads")) {
    const card = '              <div className="card mt-4 p-4">\n                <SectionLabel>Chat display</SectionLabel>\n                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">Floating chat heads show unread conversations as small avatar bubbles you can open or dismiss anywhere in the app.</p>\n                <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3 dark:border-slate-800">\n                  <span className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">Floating chat heads</span>\n                  <input type="checkbox" defaultChecked={typeof window !== "undefined" && localStorage.getItem("ft_chat_heads") !== "off"} onChange={(e) => { localStorage.setItem("ft_chat_heads", e.target.checked ? "on" : "off"); window.dispatchEvent(new Event("ft-chat-heads-change")); }} className="h-5 w-5 cursor-pointer accent-sky-500" />\n                </label>\n              </div>\n';
    s = s.replace(nb, card + nb);
    log.push("chat heads toggle");
  } else log.push("chat toggle ok");
  fs.writeFileSync(f, s);
}

/* ===== notifications: escape + delete + clear ===== */
{
  const f = path.join(R, "src/app/Notifications/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("Hide notifications")) {
    s = s.replace('import {\n  Heart, MessageCircle, UserPlus, Users, Megaphone, Bell, Check, Gamepad2,\n  Radio, BadgeCheck, Gift,\n} from "lucide-react";', 'import {\n  Heart, MessageCircle, UserPlus, Users, Megaphone, Bell, Check, Gamepad2,\n  Radio, BadgeCheck, Gift, X, Trash2, Eye,\n} from "lucide-react";');
    s = s.replace('import { useQuery } from "@tanstack/react-query";', 'import { useQuery, useQueryClient } from "@tanstack/react-query";');
    s = s.replace('export default function NotificationsPage() {\n  const [tab, setTab] = useState("all");', 'export default function NotificationsPage() {\n  const qc = useQueryClient();\n  const [tab, setTab] = useState("all");\n  const [hidden, setHidden] = useState(false);\n  const [busyId, setBusyId] = useState<number | null>(null);\n  const [clearing, setClearing] = useState(false);\n  const [marking, setMarking] = useState(false);');
    const oldA = '          actions={\n            <Button\n              variant="outline"\n              onClick={async () => {\n                await api("/api/social?action=read_notifications", { method: "POST", body: "{}" });\n                notify.success("All notifications marked as read");\n                list.refetch();\n              }}\n            >\n              <Check className="h-4 w-4" /> Mark all read\n            </Button>\n          }';
    if (s.includes(oldA)) {
      s = s.replace(oldA, [
        '          actions={',
        '            <>',
        '              <button type="button" onClick={() => setHidden((h) => !h)}',
        '                aria-label={hidden ? "Show notifications" : "Hide notifications"}',
        '                title={hidden ? "Show notifications" : "Hide notifications (escape)"}',
        '                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 active:scale-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">',
        '                {hidden ? <Eye className="h-4 w-4" /> : <X className="h-4 w-4" />}',
        '              </button>',
        '              <Button variant="outline" loading={marking} onClick={async () => {',
        '                setMarking(true);',
        '                try {',
        '                  await api("/api/social?action=read_notifications", { method: "POST", body: "{}" });',
        '                  notify.success("All notifications marked as read");',
        '                  await qc.invalidateQueries({ queryKey: ["notifications"] });',
        '                } catch (err) { notify.error((err as Error).message); } finally { setMarking(false); }',
        '              }}>',
        '                <Check className="h-4 w-4" /> Mark all read',
        '              </Button>',
        '              <Button variant="outline" loading={clearing} onClick={async () => {',
        '                if (clearing) return;',
        '                if ((list.data?.notifications || []).length === 0) { notify.info("Nothing to clear yet"); return; }',
        '                setClearing(true);',
        '                try {',
        '                  await api("/api/social?action=clear_notifications", { method: "POST", body: "{}" });',
        '                  notify.success("All notifications cleared");',
        '                  await qc.invalidateQueries({ queryKey: ["notifications"] });',
        '                } catch (err) { notify.error((err as Error).message); } finally { setClearing(false); }',
        '              }} className="border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50">',
        '                <Trash2 className="h-4 w-4" /> Clear all',
        '              </Button>',
        '            </>',
        '          }',
      ].join("\n"));
      /* row: div + inner Link + delete */
      s = s.replace('                    {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" />}\n                  </Link>', '                    {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" />}\n                    </Link>\n                  <button type="button" onClick={async () => {\n                    if (busyId) return;\n                    setBusyId(n.id);\n                    try {\n                      await api("/api/social?action=delete_notification", { method: "POST", body: JSON.stringify({ id: n.id }) });\n                      notify.success("Notification deleted");\n                      await qc.invalidateQueries({ queryKey: ["notifications"] });\n                    } catch (err) { notify.error((err as Error).message); } finally { setBusyId(null); }\n                  }} disabled={busyId === n.id} aria-label="Delete this notification" title="Delete" className="mt-0.5 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-transparent text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500 active:scale-90 disabled:opacity-40 dark:hover:bg-rose-500/10">\n                    {busyId === n.id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-rose-500" /> : <Trash2 className="h-4 w-4" />}\n                  </button>\n                  </div>');
      s = s.replace('                return (\n                  <Link\n                    key={n.id}\n                    href={n.actionUrl || "/NewsFeed"}\n', '                return (\n                  <div\n                    key={n.id}\n');
      s = s.replace('                    <div className="relative">\n                      <Avatar name={n.fromUserName}', '                    <Link href={n.actionUrl || "/NewsFeed"} className="flex min-w-0 flex-1 items-start gap-3">\n                    <div className="relative">\n                      <Avatar name={n.fromUserName}');
      const listA = '        <div className="mt-4">\n          {list.isLoading ? (';
      if (s.includes(listA)) {
        s = s.replace(listA, '        {hidden ? (\n          <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-4">\n            <p className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">Notifications hidden — your alerts are safe and still counted.</p>\n            <Button size="sm" onClick={() => setHidden(false)}><Eye className="h-4 w-4" /> Show notifications</Button>\n          </div>\n        ) : (\n        <div className="mt-4">\n          {list.isLoading ? (');
        const prefA = '        <div className="card mt-6 p-5">\n          <SectionLabel>Notification preferences</SectionLabel>';
        if (s.includes(prefA)) s = s.replace(prefA, '        )}\n\n        <div className="card mt-6 p-5">\n          <SectionLabel>Notification preferences</SectionLabel>');
      }
      log.push("notifs");
    }
    fs.writeFileSync(f, s);
  } else log.push("notifs ok");
}

/* ===== profile + newsfeed ===== */
{
  let pf = fs.readFileSync(path.join(R, "src/app/Profile/page.tsx"), "utf8");
  if (!pf.includes("ftv2-profile-v2")) {
    pf = pf.replace('<div className="mx-auto w-full max-w-[860px]">', '<div className="ftv2-profile-v2 ftv2-real-profile mx-auto w-full max-w-[860px]">');
    pf = pf.split('<div className="flex flex-wrap gap-2">').join('<div className="ftv2-actions flex flex-wrap items-center gap-2">');
    fs.writeFileSync(path.join(R, "src/app/Profile/page.tsx"), pf);
    log.push("profile");
  } else log.push("profile ok");

  const nf = path.join(R, "src/app/NewsFeed/page.tsx");
  let n = fs.readFileSync(nf, "utf8");
  if (!n.includes("data-activity-card")) {
    n = n.replace('{/* live notification panel */}\n      <div className="card p-4">', '{/* live notification panel */}\n      <div data-activity-card className="card p-4">');
    const a = '<SectionLabel>Activity</SectionLabel>\n          <Link href="/Notifications" className="text-[11px] font-semibold text-sky-600">See all</Link>';
    if (n.includes(a)) {
      n = n.replace(a, '<SectionLabel>Activity</SectionLabel>\n          <div className="flex items-center gap-2"><Link href="/Notifications" className="text-[11px] font-semibold text-sky-600">See all</Link><button type="button" aria-label="Close notifications" onClick={(e)=>{const c=e.currentTarget.closest("[data-activity-card]") as HTMLElement|null; if(c)c.style.display="none";}} className="grid h-7 w-7 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-90 cursor-pointer"><X className="h-4 w-4"/></button></div>');
      fs.writeFileSync(nf, n);
      log.push("newsfeedX");
    } else log.push("newsfeed anchor shifted");
  } else log.push("newsfeed ok");
}

/* ===== admin: Flowy studio + store photo control ===== */
{
  const f = path.join(R, "src/app/AdminPanel/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes('key: "flowy"')) {
    const a = '  { key: "bots", label: "Vanessa & Finetroubles (Bots & Push)", desc: "Engineer bots, auto-repair, escalations & force push", icon: Bot },';
    if (s.includes(a)) {
      s = s.replace(a, a + '\n  { key: "flowy", label: "Flowy Concierge (Voice AI)", desc: "Name, avatar, real recorded voice & welcome message", icon: Sparkles },');
      const r = '              {section === "bots" && <BotsAndPushStudio creds={creds} />}';
      if (s.includes(r)) {
        s = s.replace(r, r + '\n              {section === "flowy" && <FlowyStudio creds={creds} />}');
        s += "\n" + fs.readFileSync(path.join(SRC, "FlowyStudio.tsx"), "utf8") + "\n";
        if (!/useCallback/.test(s.split("\n")[2] || "")) s = s.replace('import { useEffect, useRef, useState } from "react";', 'import { useEffect, useCallback, useRef, useState } from "react";');
        if (!/\bMic,/.test(s)) s = s.replace("  Megaphone, Settings as SettingsIcon, LogOut, Lock, MapPin, Activity, RefreshCw, Trash2,", "  Megaphone, Settings as SettingsIcon, LogOut, Lock, MapPin, Activity, RefreshCw, Trash2, Mic, Square,");
        log.push("admin flowy");
      }
    }
  } else log.push("admin flowy ok");

  /* spaces panel: photo editor for admins */
  if (!s.includes("StorePhotoEditor")) {
    s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport StorePhotoEditor from "@/components/StorePhotoEditor";');
    /* add a store-photo card into the SpacesPanel: anchor on the spaces heading */
    const spA = /(<SectionLabel>Marketplace Spaces &amp; Store Owners<\/SectionLabel>|<SectionLabel>Marketplace Spaces<\/SectionLabel>)/;
    const spAlt = /(\{section === "spaces" && <SpacesPanel)/;
    if (spA.test(s)) {
      s = s.replace(spA, '$1\n          <StorePhotoControl creds={creds} />');
    } else if (spAlt.test(s)) {
      /* fallback handled inside SpacesPanel below */
    }
    /* append StorePhotoControl */
    s += "\n" + STORE_PHOTO_CONTROL + "\n";
    log.push("admin store photo");
  } else log.push("admin photo ok");
  fs.writeFileSync(f, s);
}

/* ===== voice route: ElevenLabs ===== */
{
  const f = path.join(R, "src/app/api/flowy/voice/route.ts");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("ELEVENLABS_API_KEY")) {
    const tokLine = "  const token = process.env.CLOUDFLARE_API_TOKEN;";
    must(s.includes(tokLine), "voice token line");
    const add = [
      '',
      '  // Highest quality: a real cloned human voice via ElevenLabs when configured.',
      '  const elKey = process.env.ELEVENLABS_API_KEY;',
      '  const elVoice = process.env.ELEVENLABS_VOICE_ID;',
      '  if (elKey && elVoice) {',
      '    try {',
      '      const elBody = (await req.clone().json().catch(() => ({}))) as TtsBody;',
      '      const elText = (elBody.text || "").trim().slice(0, 900);',
      '      if (elText) {',
      '        const elRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${elVoice}`, {',
      '          method: "POST",',
      '          headers: { "xi-api-key": elKey, "Content-Type": "application/json", Accept: "audio/mpeg" },',
      '          body: JSON.stringify({ text: elText, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.45, similarity_boost: 0.9, style: 0.35, use_speaker_boost: true } }),',
      '        });',
      '        if (elRes.ok) {',
      '          const buf = Buffer.from(await elRes.arrayBuffer());',
      '          return NextResponse.json({ ok: true, audio: buf.toString("base64"), mime: "audio/mpeg", provider: "elevenlabs-clone" });',
      '        }',
      '      }',
      '    } catch {',
      '      // fall through',
      '    }',
      '  }',
      '',
    ].join("\n");
    s = s.replace(tokLine, tokLine + "\n" + add);
    fs.writeFileSync(f, s);
    log.push("elevenlabs");
  } else log.push("elevenlabs ok");
}

/* ===== flowy widget: voice clips ===== */
{
  const f = path.join(R, "src/components/flowy/FlowyWidget.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("voiceClips")) {
    s = s.replace('  const [voiceNote, setVoiceNote] = useState("");', '  const [voiceNote, setVoiceNote] = useState("");\n  const [voiceClips, setVoiceClips] = useState<{ id: string; label: string; url: string; keywords: string[] }[]>([]);\n  const [voiceEnabled, setVoiceEnabled] = useState(true);');
    s = s.replace('    // Premium AI voice is optional: activates only if the server has a TTS key', '    // Admin-recorded real human voice clips (voice cloning)\n    fetch("/api/bot?action=flowy_voice_get", { cache: "no-store" })\n      .then((r) => r.json())\n      .then((d) => { setVoiceClips(d?.clips || []); setVoiceEnabled(d?.enabled !== false); })\n      .catch(() => undefined);\n    // Premium AI voice is optional: activates only if the server has a TTS key');
    const m = s.match(/  const speak = \(text: string\) => \{[\s\S]*?\n  \};/);
    must(m, "flowy speak fn");
    const rep = [
      '  const speak = (text: string) => {',
      '    if (!speakerRef.current) return;',
      '    if (voiceEnabled && voiceClips.length > 0) {',
      '      const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\\s+/).filter(Boolean);',
      '      const scored = voiceClips',
      '        .map((c) => ({ clip: c, hits: c.keywords.filter((k) => words.includes(k.toLowerCase())).length }))',
      '        .sort((a, b) => b.hits - a.hits);',
      '      if (scored[0] && scored[0].hits > 0) {',
      '        void new Audio(scored[0].clip.url).play().catch(() => undefined);',
      '        setVoiceNote("Real recorded voice · " + scored[0].clip.label);',
      '        return;',
      '      }',
      '    }',
      '    if (serverVoiceReady) {',
      '      fetch("/api/flowy/voice", {',
      '        method: "POST",',
      '        headers: { "Content-Type": "application/json" },',
      '        body: JSON.stringify({ text, lang }),',
      '      })',
      '        .then(async (r) => {',
      '          if (!r.ok) throw new Error("no tts");',
      '          const j = (await r.json()) as { audio?: string; mime?: string };',
      '          if (!j.audio) throw new Error("no audio");',
      '          const src = j.audio.startsWith("data:") ? j.audio : `data:${j.mime || "audio/mpeg"};base64,${j.audio}`;',
      '          void new Audio(src).play();',
      '          setVoiceNote("Premium AI voice");',
      '        })',
      '        .catch(() => speakWithDevice(text));',
      '      return;',
      '    }',
      '    speakWithDevice(text);',
      '  };',
    ].join("\n");
    s = s.replace(m[0], rep);
    fs.writeFileSync(f, s);
    log.push("flowy clips");
  } else log.push("flowy clips ok");
}

/* ===== CSS ===== */
{
  const f = path.join(R, "src/app/globals.css");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("ftv2 profile polish")) {
    s += [
      '',
      '/* ftv2 profile polish */',
      '.ftv2-profile-v2 { -webkit-font-smoothing: antialiased; }',
      '.ftv2-profile-v2 .card { border-radius: 24px; box-shadow: 0 22px 54px -34px rgba(15,23,42,.5); }',
      '.ftv2-profile-v2 .ftv2-actions { gap: .55rem; }',
      '.ftv2-profile-v2 .ftv2-actions button { border-radius: 9999px; }',
      '',
      '@keyframes ftshake { 0%,100% { transform: translateX(0) } 15% { transform: translateX(-6px) } 30% { transform: translateX(6px) } 45% { transform: translateX(-4px) } 60% { transform: translateX(4px) } 75% { transform: translateX(-2px) } }',
      '.ft-buzz { animation: ftshake .6s ease; }',
      '',
      '.ftv2-cart .card { padding: .75rem; }',
      '.ftv2-cart .duotone { border-radius: .75rem; }',
      '.ftv2-cart .sticky.bottom-0 { border-radius: 1.25rem 1.25rem 0 0; box-shadow: 0 -14px 34px -20px rgba(15,23,42,.45); padding-bottom: calc(env(safe-area-inset-bottom) + .75rem); }',
      '@media (min-width:1024px) { .ftv2-cart .card { padding: 1.1rem; } .ftv2-cart .sticky.bottom-0 { border-radius: 1.25rem; } }',
      '',
      '[data-theme-key="deep_navy"] header { border-bottom: 2px solid #13294b; }',
      '',
    ].join("\n");
    fs.writeFileSync(f, s);
    log.push("css");
  } else log.push("css ok");
}

/* ===== payment accordions ===== */
{
  const map = [
    ["src/app/Cart/page.tsx", "amountLabel={fmtMoney(total)}"],
    ["src/app/MarketplaceSpace/page.tsx", "slipUrl={receipt}"],
    ["src/app/Verification/page.tsx", null],
    ["src/app/CoinShop/page.tsx", null],
    ["src/app/ProductDetail/page.tsx", "amountLabel={item ? fmtMoney(item.price, item.currency) : \"\"}"],
  ];
  for (const [rel, extra] of map) {
    const fp = path.join(R, rel);
    if (!fs.existsSync(fp)) continue;
    let s = fs.readFileSync(fp, "utf8");
    if (s.includes("PaymentAccordion")) continue;
    let added = false;
    if (!added && s.includes('import { api } from "@/lib/api";')) {
      s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
      added = true;
    }
    if (!added && s.includes('import { api, fmtCoins, fmtMoney } from "@/lib/api";')) {
      s = s.replace('import { api, fmtCoins, fmtMoney } from "@/lib/api";', 'import { api, fmtCoins, fmtMoney } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
      added = true;
    }
    if (!added && s.includes('import { api, fmtMoney } from "@/lib/api";')) {
      s = s.replace('import { api, fmtMoney } from "@/lib/api";', 'import { api, fmtMoney } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
      added = true;
    }
    if (!added) continue;
    s = s.replace(/import type \{ PaymentMethodConfig \} from "@\/lib\/siteContent";\n/g, "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{\((?:payments\.data\?\.methods|methods) \|\| \[\]\)\.map\(\(m\) => \([\s\S]*?\n\s*\)\)\}/);
    if (a) {
      const label = extra ? " " + extra : "";
      s = s.replace(a[0], "<PaymentAccordion methods={(payments.data?.methods || []) as PaymentMethod[]}" + label + " />");
      log.push("accordion:" + rel.split("/")[2]);
    }
    fs.writeFileSync(fp, s);
  }
}

fs.writeFileSync(path.join(R, "patch-log.txt"), log.join(" | "));
console.log("ALL PATCHED:", log.join(" | "));
