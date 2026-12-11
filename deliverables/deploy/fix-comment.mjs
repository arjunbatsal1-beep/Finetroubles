import fs from "node:fs";

/* ---- 1) feed route: repair the garbled story_comment block ---- */
{
  const f = "/tmp/orig/src/app/api/feed/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const lines = s.split("\n");

  /* find the garbled single-line story_comment (it contains "story_comment" and "me.id" on one line) */
  let idx = -1;
  for (let k = 0; k < lines.length; k++) {
    if (lines[k].includes('action === "story_comment"') && lines[k].includes("me.id")) { idx = k; break; }
  }
  if (idx >= 0) {
    const clean = [
      '  if (action === "story_comment") {',
      '    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });',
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
    ].join("\n");
    /* the garbled block may span 1-2 lines; drop the following duplicate guard line if present */
    let dropCount = 1;
    if (lines[idx + 1] && lines[idx + 1].includes('if (!me) return NextResponse.json({ error: "Sign in required" }')) dropCount = 2;
    lines.splice(idx, dropCount, clean);
    s = lines.join("\n");
    fs.writeFileSync(f, s);
    console.log("story_comment block repaired");
  } else console.log("story_comment block already clean");
}

/* ---- 2) NewsFeed: add Send icon ---- */
{
  const f = "/tmp/orig/src/app/NewsFeed/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!/\bSend\b/.test(s.split("\n").filter((x) => x.includes('from "lucide-react"')).join("\n"))) {
    s = s.replace("  BarChart3,\n} from \"lucide-react\";", "  BarChart3,\n  Send,\n} from \"lucide-react\";");
    fs.writeFileSync(f, s);
    console.log("Send icon added");
  } else console.log("Send icon present");
}
