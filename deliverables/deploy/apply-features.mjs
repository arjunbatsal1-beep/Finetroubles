import fs from "node:fs";
import path from "node:path";

const R = "/tmp/orig";
const log = [];

/* ============================================================
 * 1) PRESENCE — ensure actions exist + appSettings import (fixes the error)
 * ============================================================ */
{
  const f = path.join(R, "src/app/api/chat/route.ts");
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(
      'import { conversations, messages, users, notifications, connections, profiles } from "@/db/schema";',
      'import { conversations, messages, users, notifications, connections, profiles, appSettings } from "@/db/schema";',
    );
    l.push("appSettings import");
  }

  if (!s.includes('action === "presence_get"')) {
    const anc = '  if (action === "online") {';
    if (!s.includes(anc)) { console.error("MISS online anchor"); process.exit(2); }
    s = s.replace(
      anc,
      [
        '  if (action === "presence_get") {',
        '    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, "presence:" + me.id)).limit(1);',
        '    const value = (row?.value as { status?: string } | undefined)?.status;',
        '    return NextResponse.json({ ok: true, status: value && ["available","busy","away","invisible"].includes(value) ? value : "available" });',
        '  }',
        '',
      ].join(" ") + anc,
    );
    l.push("presence_get");
  }

  if (!s.includes('action === "presence_set"')) {
    const anc = '  if (action === "clear") {';
    if (!s.includes(anc)) { console.error("MISS clear anchor"); process.exit(3); }
    s = s.replace(
      anc,
      [
        '  if (action === "presence_set") {',
        '    const status = String((body as Record<string, unknown>).status || "available");',
        '    const allowed = ["available", "busy", "away", "invisible"];',
        '    if (!allowed.includes(status)) return NextResponse.json({ error: "Invalid status" }, { status: 400 });',
        '    const key = "presence:" + me.id;',
        '    await db',
        '      .insert(appSettings)',
        '      .values({ key, value: { status } })',
        '      .onConflictDoUpdate({ target: appSettings.key, set: { value: { status }, updatedAt: new Date() } });',
        '    const [check] = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);',
        '    const saved = (check?.value as { status?: string } | undefined)?.status;',
        '    return NextResponse.json({ ok: true, status: saved || status });',
        '  }',
        '',
      ].join(" ") + anc,
    );
    l.push("presence_set");
  }

  /* buzz + seen too (needed by the Messages UI) */
  if (!s.includes('action === "buzz"')) {
    const anc = '  if (action === "clear") {';
    if (s.includes(anc)) {
      s = s.replace(
        anc,
        [
          '  if (action === "buzz") {',
          '    const conversationId = Number((body as Record<string, unknown>).conversation_id);',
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
          '    const conversationId = Number((body as Record<string, unknown>).conversation_id);',
          '    await db.update(messages).set({ isRead: true, seenAt: new Date() }).where(and(eq(messages.conversationId, conversationId), sql`${messages.senderId} <> ${me.id}`));',
          '    return NextResponse.json({ ok: true });',
          '  }',
          '',
        ].join(" ") + anc,
      );
      l.push("buzz/seen");
    }
  }

  fs.writeFileSync(f, s);
  log.push("presence(" + l.join(",") + ")");
}

/* ============================================================
 * 2) STORIES — 24h expiry enforced (auto-hide + auto-delete)
 * ============================================================ */
{
  const f = path.join(R, "src/app/api/feed/route.ts");
  let s = fs.readFileSync(f, "utf8");
  const old = '  if (action === "stories") {\n    const rows = await db.select().from(stories).orderBy(desc(stories.createdAt)).limit(24);\n    return NextResponse.json({ stories: rows });\n  }';
  if (s.includes(old)) {
    const neu = [
      '  if (action === "stories") {',
      '    // Stories last 24 hours then disappear.',
      '    await db.delete(stories).where(sql`${stories.expiresAt} <= now()`);',
      '    const rows = await db',
      '      .select()',
      '      .from(stories)',
      '      .where(sql`${stories.expiresAt} > now()`)',
      '      .orderBy(desc(stories.createdAt))',
      '      .limit(24);',
      '    return NextResponse.json({ stories: rows });',
      '  }',
    ].join("\n");
    s = s.replace(old, neu);
    log.push("stories 24h expiry");
  } else log.push("stories anchor shifted");

  /* story stats + comments (stored in appSettings so no schema change is needed) */
  if (!s.includes('action === "story_stats"')) {
    const anc = '  if (action === "story_react") {';
    if (!s.includes(anc)) { console.error("MISS story_react"); process.exit(4); }
    s = s.replace(
      anc,
      [
        '  if (action === "story_comment") {',
        '    const id = Number((body as Record<string, unknown>).id);',
        '    const text = String((body as Record<string, unknown>).content || "").trim().slice(0, 300);',
        '    if (!text) return NextResponse.json({ error: "Write a short reply first." }, { status: 400 });',
        '    const [s0] = await db.select().from(stories).where(eq(stories.id, id)).limit(1);',
        '    if (!s0) return NextResponse.json({ error: "Story not found" }, { status: 404 });',
        '    const key = "story_comments:" + id;',
        '    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);',
        '    const list = (((row?.value as { comments?: unknown })?.comments as { authorId: number; authorName: string; authorAvatar: string; content: string; at: string }[]) || []);',
        '    const next = [...list, { authorId: me.id, authorName: me.fullName, authorAvatar: me.avatarUrl || "", content: text, at: new Date().toISOString() }];',
        '    await db.insert(appSettings).values({ key, value: { comments: next } }).onConflictDoUpdate({ target: appSettings.key, set: { value: { comments: next }, updatedAt: new Date() } });',
        '    if (s0.authorId !== me.id) {',
        '      await db.insert(notifications).values({ userId: s0.authorId, type: "mention", fromUserId: me.id, fromUserName: me.fullName, fromUserAvatar: me.avatarUrl || "", content: "replied to your story: " + text.slice(0, 60), actionUrl: "/NewsFeed" });',
        '    }',
        '    return NextResponse.json({ ok: true, comments: next });',
        '  }',
        '',
        '  if (action === "story_stats") {',
        '    const id = Number(p.get("id"));',
        '    const [s0] = await db.select().from(stories).where(eq(stories.id, id)).limit(1);',
        '    if (!s0) return NextResponse.json({ error: "Story not found" }, { status: 404 });',
        '    if (!me || me.id !== s0.authorId) {',
        '      return NextResponse.json({ error: "Only the story owner can see these stats." }, { status: 403 });',
        '    }',
        '    const viewerIds = ((s0.viewerIds as number[]) || []).filter((v) => v !== s0.authorId);',
        '    const people = viewerIds.length ? await db.select({ id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl, isVerified: users.isVerified }).from(users).where(inArray(users.id, viewerIds)) : [];',
        '    const byId = new Map(people.map((u) => [u.id, u]));',
        '    const viewers = viewerIds.map((id2) => ({ id: id2, fullName: byId.get(id2)?.fullName || "Member", avatarUrl: byId.get(id2)?.avatarUrl || "", isVerified: Boolean(byId.get(id2)?.isVerified) }));',
        '    const reactions = Object.entries(((s0.reactions as Record<string, number>) || {})).map(([emoji, count]) => ({ emoji, count }));',
        '    const [crow] = await db.select().from(appSettings).where(eq(appSettings.key, "story_comments:" + id)).limit(1);',
        '    const comments = (((crow?.value as { comments?: unknown })?.comments as { authorId: number; authorName: string; authorAvatar: string; content: string; at: string }[]) || []);',
        '    return NextResponse.json({ ok: true, viewsCount: s0.viewsCount, viewers, reactions, comments, expiresAt: s0.expiresAt });',
        '  }',
        '',
      ].join(" ") + anc,
    );
    log.push("story stats/comment API");
  }

  /* appSettings import in feed route */
  if (!/appSettings/.test(s.split("\n").filter((x) => x.startsWith("import ")).join("\n"))) {
    s = s.replace(/(import \{[^}]*\} from "@\/db\/schema";)/, (m) => m.replace("}", ", appSettings }"));
    log.push("feed appSettings import");
  }

  fs.writeFileSync(f, s);
}

/* ============================================================
 * 3) STORY VIEWER — owner sees viewers, likes, reactions, comments
 * ============================================================ */
{
  const f = path.join(R, "src/app/NewsFeed/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  /* stats state + fetch inside StoryViewer */
  const anchorA = '    api("/api/feed?action=story_view", { method: "POST", body: JSON.stringify({ id: story.id }) }).catch(() => {});';
  if (s.includes(anchorA) && !s.includes("storyStats")) {
    s = s.replace(
      anchorA,
      anchorA +
        '\n    // Story owner: load viewers, likes, reactions and replies for this story.',
    );
    /* add state after the StoryViewer's first useState */
    const stA = s.match(/function StoryViewer\(\{[\s\S]*?\}\) \{\n/);
    if (stA) {
      const insertAt = s.indexOf(stA[0]) + stA[0].length;
      const stateBlock = [
        "  const [stats, setStats] = useState<{",
        "    viewers: { id: number; fullName: string; avatarUrl: string; isVerified: boolean }[];",
        "    reactions: { emoji: string; count: number }[];",
        "    comments: { authorName: string; authorAvatar: string; content: string; at: string }[];",
        "    viewsCount: number;",
        "  } | null>(null);",
        '  const [statsOpen, setStatsOpen] = useState(false);',
        '  const [reply, setReply] = useState("");',
        "",
        "  const loadStats = () => {",
        '    api<{ viewers: { id: number; fullName: string; avatarUrl: string; isVerified: boolean }[]; reactions: { emoji: string; count: number }[]; comments: { authorName: string; authorAvatar: string; content: string; at: string }[]; viewsCount: number }>(',
        '      "/api/feed?action=story_stats&id=" + story.id,',
        "    )",
        "      .then((d) => setStats(d))",
        '      .catch(() => setStats(null));',
        "  };",
        "",
        "  const sendReply = () => {",
        "    const text = reply.trim();",
        "    if (!text) return;",
        '    api<{ comments: { authorName: string; authorAvatar: string; content: string; at: string }[] }>("/api/feed?action=story_comment", {',
        "      method: \"POST\",",
        "      body: JSON.stringify({ id: story.id, content: text }),",
        "    })",
        "      .then((d) => {",
        "        setReply(\"\");",
        "        setStats((prev) => (prev ? { ...prev, comments: d.comments } : prev));",
        '        notify.success("Reply sent");',
        "      })",
        "      .catch((err) => notify.error((err as Error).message));",
        "  };",
        "",
      ].join("\n");
      s = s.slice(0, insertAt) + stateBlock + s.slice(insertAt);
      l.push("stats state");
    }
    l.push("stats hook comment");
  }

  /* insights button in the story header (visible to the owner) */
  const closeBtnA = '            <button\n              type="button"\n              onClick={onClose}\n              aria-label="Close story"';
  if (s.includes(closeBtnA) && !s.includes("Story insights")) {
    s = s.replace(
      closeBtnA,
      [
        '            <button',
        '              type="button"',
        '              onClick={() => { setStatsOpen((o) => !o); if (!stats) loadStats(); }}',
        '              aria-label="Story insights"',
        '              title="Who viewed, liked, reacted & replied"',
        '              className="grid h-9 w-9 place-items-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25 cursor-pointer"',
        '            >',
        '              <BarChart3 className="h-4 w-4" />',
        '            </button>',
        "            <button",
        "              type=\"button\"",
        "              onClick={onClose}",
        '              aria-label="Close story"',
      ].join("\n"),
    );
    l.push("insights button");
  }

  /* insights panel + reply box above the reaction bar */
  if (!s.includes("Story insights")) {
    /* insert panel just before the closing of the story card footer area */
    const insertAnchor = '        {/* Bottom story actions */}';
    if (s.includes(insertAnchor)) {
      const panel = [
        '        {statsOpen ? (',
        '          <div className="absolute inset-x-0 bottom-0 z-30 max-h-[52%] overflow-y-auto rounded-t-3xl border-t border-white/15 bg-slate-900/95 p-4 backdrop-blur" style={{ WebkitOverflowScrolling: "touch" }}>',
        '            <div className="mb-2.5 flex items-center justify-between">',
        '              <p className="text-[12.5px] font-extrabold text-white">Story insights</p>',
        '              <button type="button" onClick={() => setStatsOpen(false)} aria-label="Close insights" className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-white/15 text-white active:scale-90">',
        '                <X className="h-3.5 w-3.5" />',
        '              </button>',
        '            </div>',
        '            {!stats ? (',
        '              <p className="py-4 text-center text-[11.5px] font-semibold text-white/60">Loading insights…</p>',
        '            ) : (',
        '              <div className="space-y-3">',
        '                <div className="grid grid-cols-3 gap-2 text-center">',
        '                  <div className="rounded-2xl bg-white/10 px-2 py-2">',
        '                    <p className="text-base font-black tabular-nums">{stats.viewsCount}</p>',
        '                    <p className="text-[9.5px] font-bold uppercase tracking-wide text-white/60">Views</p>',
        '                  </div>',
        '                  <div className="rounded-2xl bg-white/10 px-2 py-2">',
        '                    <p className="text-base font-black tabular-nums">{stats.reactions.reduce((n, r) => n + r.count, 0)}</p>',
        '                    <p className="text-[9.5px] font-bold uppercase tracking-wide text-white/60">Reactions</p>',
        '                  </div>',
        '                  <div className="rounded-2xl bg-white/10 px-2 py-2">',
        '                    <p className="text-base font-black tabular-nums">{stats.comments.length}</p>',
        '                    <p className="text-[9.5px] font-bold uppercase tracking-wide text-white/60">Replies</p>',
        '                  </div>',
        '                </div>',
        '',
        '                {stats.reactions.length > 0 ? (',
        '                  <div className="flex flex-wrap gap-1.5">',
        '                    {stats.reactions.map((r) => (',
        '                      <span key={r.emoji} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-bold">',
        '                        {r.emoji} <span className="tabular-nums">{r.count}</span>',
        '                      </span>',
        '                    ))}',
        '                  </div>',
        '                ) : null}',
        '',
        '                <div>',
        '                  <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wide text-white/55">Viewed by</p>',
        '                  {stats.viewers.length === 0 ? (',
        '                    <p className="text-[11.5px] text-white/55">No viewers yet.</p>',
        '                  ) : (',
        '                    <div className="space-y-1.5">',
        '                      {stats.viewers.slice(0, 20).map((v) => (',
        '                        <div key={v.id} className="flex items-center gap-2">',
        '                          <Avatar name={v.fullName} src={v.avatarUrl || undefined} size={26} verified={v.isVerified} />',
        '                          <span className="truncate text-[11.5px] font-semibold text-white/90">{v.fullName}</span>',
        '                        </div>',
        '                      ))}',
        '                    </div>',
        '                  )}',
        '                </div>',
        '',
        '                <div>',
        '                  <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wide text-white/55">Replies</p>',
        '                  {stats.comments.length === 0 ? (',
        '                    <p className="text-[11.5px] text-white/55">No replies yet.</p>',
        '                  ) : (',
        '                    <div className="space-y-2">',
        '                      {stats.comments.slice(-10).map((c, i) => (',
        '                        <div key={c.at + i} className="flex items-start gap-2">',
        '                          <Avatar name={c.authorName} src={c.authorAvatar || undefined} size={24} />',
        '                          <div className="min-w-0 flex-1 rounded-xl bg-white/10 px-2.5 py-1.5">',
        '                            <p className="text-[10.5px] font-bold text-white/80">{c.authorName}</p>',
        '                            <p className="text-[11.5px] leading-snug text-white/90">{c.content}</p>',
        '                          </div>',
        '                        </div>',
        '                      ))}',
        '                    </div>',
        '                  )}',
        '                </div>',
        '              </div>',
        '            )}',
        '          </div>',
        '        ) : null}',
        '',
      ].join("\n") + insertAnchor;
      s = s.replace(insertAnchor, panel);
      l.push("insights panel");
    } else l.push("panel anchor shifted");
  }

  /* reply box for everyone (comment on a story) */
  if (!s.includes("Reply to this story")) {
    const actionA = '        {/* Bottom story actions */}';
    if (s.includes(actionA)) {
      const replyBox = [
        '        {/* Reply to this story */}',
        '        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-2 bg-gradient-to-t from-black/80 to-transparent p-4 pt-8">',
        '          <input',
        '            value={reply}',
        '            onChange={(e) => setReply(e.target.value)}',
        '            onKeyDown={(e) => e.key === "Enter" && sendReply()}',
        '            placeholder="Reply to this story…"',
        '            aria-label="Reply to this story"',
        '            className="h-11 min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-[12.5px] font-semibold text-white outline-none backdrop-blur placeholder:text-white/55 focus:border-white/40"',
        '          />',
        '          <button',
        '            type="button"',
        '            onClick={sendReply}',
        '            disabled={!reply.trim()}',
        '            aria-label="Send reply"',
        '            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--ft-brand)] text-white transition hover:brightness-110 active:scale-90 disabled:opacity-40"',
        '          >',
        '            <Send className="h-4 w-4" />',
        '          </button>',
        '        </div>',
        '',
      ].join("\n") + actionA;
      s = s.replace(actionA, replyBox);
      l.push("reply box");
    } else l.push("reply anchor shifted");
  }

  /* icons import */
  if (!/BarChart3/.test(s.split("\n").filter((x) => x.startsWith("import {")).join("\n"))) {
    s = s.replace(/} from "lucide-react";/, "  BarChart3,\n} from \"lucide-react\";");
    l.push("icons");
  }

  fs.writeFileSync(f, s);
  log.push("storyViewer(" + l.join(",") + ")");
}

/* ============================================================
 * 4) CALL STUDIO — WhatsApp-style true fullscreen for video calls
 * ============================================================ */
{
  const f = path.join(R, "src/components/CallStudio.tsx");
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  /* default to fullscreen; keep the toggle to shrink */
  s = s.replace('  const [expanded, setExpanded] = useState(false);', '  const [expanded, setExpanded] = useState(true);');
  l.push("expanded default");

  /* full-bleed styling when expanded (no rounded corners, no margins) */
  s = s.replace(
    'expanded ? "h-[94vh] max-w-6xl" : "max-h-[90vh] max-w-3xl"',
    'expanded ? "h-dvh max-w-none rounded-none border-0" : "max-h-[90vh] max-w-3xl"',
  );
  l.push("fullscreen styling");

  /* outer wrapper: no padding when expanded */
  s = s.replace(
    'className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-2 backdrop-blur-md sm:p-6"',
    'className={cx("fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 backdrop-blur-md", expanded ? "p-0" : "p-2 sm:p-6")}',
  );
  l.push("wrapper padding");

  fs.writeFileSync(f, s);
  log.push("callStudio(" + l.join(",") + ")");
}

/* ============================================================
 * 5) FLOWY SETTINGS — upload a voice clip file (not only record)
 * ============================================================ */
{
  const f = path.join(R, "src/app/AdminPanel/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("Upload a voice clip")) {
    const anchor = '              <Button className="flex-1" onClick={startRec}><Mic className="h-4 w-4" /> Record clip</Button>';
    if (s.includes(anchor)) {
      s = s.replace(
        anchor,
        [
          anchor,
          '              <label className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-[12.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">',
          '                <Upload className="h-4 w-4" /> Upload a voice clip',
          '                <input',
          '                  type="file"',
          '                  accept="audio/*"',
          '                  className="hidden"',
          '                  onChange={async (e) => {',
          '                    const file = e.target.files?.[0];',
          '                    e.target.value = "";',
          '                    if (!file) return;',
          '                    try {',
          '                      const { compressBeforeUpload } = await import("@/lib/compress");',
          '                      const { file: toSend } = await compressBeforeUpload(file);',
          '                      const fd = new FormData();',
          '                      fd.append("file", toSend);',
          '                      notify.info("Uploading voice clip…");',
          '                      const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());',
          '                      if (!up.url) throw new Error(up.error || "Upload failed");',
          '                      const next: VoiceClip = { id: "clip-" + Date.now(), label: clipLabel || "Clip", url: up.url, keywords: (clipLabel || "clip").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean) };',
          '                      await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips: [...clips, next], enabled: voiceEnabled }) });',
          '                      setClips((c) => [...c, next]);',
          '                      notify.success("Voice clip uploaded — Flowy can now speak with it!");',
          '                    } catch (err) {',
          '                      notify.error((err as Error).message);',
          '                    }',
          '                  }}',
          '                />',
          '              </label>',
        ].join("\n"),
      );
      log.push("voice upload button");
    } else log.push("voice anchor shifted");
  } else log.push("voice upload ok");
  if (!/\bUpload,/.test(s.split("\n").filter((x) => x.includes('from "lucide-react"')).join("\n"))) {
    s = s.replace("  Megaphone, Settings as SettingsIcon,", "  Upload,\n  Megaphone, Settings as SettingsIcon,");
    log.push("Upload icon");
  }
  fs.writeFileSync(f, s);
}

fs.writeFileSync(path.join(R, "patch-log.txt"), log.join(" | "));
console.log("NEW FEATURES PATCHED:", log.join(" | "));
