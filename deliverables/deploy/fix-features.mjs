import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* ---- 1) feed route: guard `me` + read id from body in POST actions ---- */
{
  const f = R + "/src/app/api/feed/route.ts";
  let s = fs.readFileSync(f, "utf8");

  /* story_comment: add me guard */
  s = s.replace(
    '  if (action === "story_comment") {\n    const id = Number((body as Record<string, unknown>).id);',
    '  if (action === "story_comment") {\n    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });\n    const id = Number((body as Record<string, unknown>).id);',
  );

  /* story_stats: guard me + read id from body (it was mistakenly using `p`) */
  const statsOld = s.match(/  if \(action === "story_stats"\) \{[\s\S]*?\n  \}/);
  if (statsOld) {
    const statsNew = [
      '  if (action === "story_stats") {',
      '    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });',
      '    const id = Number((body as Record<string, unknown>).id);',
      '    const [s0] = await db.select().from(stories).where(eq(stories.id, id)).limit(1);',
      '    if (!s0) return NextResponse.json({ error: "Story not found" }, { status: 404 });',
      '    if (me.id !== s0.authorId) {',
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
    ].join("\n");
    s = s.replace(statsOld[0], statsNew);
    log.push("story_stats guarded");
  }

  /* the client calls story_stats via GET query — also allow GET access */
  const getAnc = '  if (action === "stories") {';
  if (s.includes(getAnc) && !s.includes('action === "story_stats_get"')) {
    s = s.replace(
      getAnc,
      [
        '  if (action === "story_stats_get") {',
        '    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });',
        '    const id = Number(p.get("id"));',
        '    const [s0] = await db.select().from(stories).where(eq(stories.id, id)).limit(1);',
        '    if (!s0) return NextResponse.json({ error: "Story not found" }, { status: 404 });',
        '    if (me.id !== s0.authorId) return NextResponse.json({ error: "Only the story owner can see these stats." }, { status: 403 });',
        '    const viewerIds = ((s0.viewerIds as number[]) || []).filter((v) => v !== s0.authorId);',
        '    const people = viewerIds.length ? await db.select({ id: users.id, fullName: users.fullName, avatarUrl: users.avatarUrl, isVerified: users.isVerified }).from(users).where(inArray(users.id, viewerIds)) : [];',
        '    const byId = new Map(people.map((u) => [u.id, u]));',
        '    const viewers = viewerIds.map((id2) => ({ id: id2, fullName: byId.get(id2)?.fullName || "Member", avatarUrl: byId.get(id2)?.avatarUrl || "", isVerified: Boolean(byId.get(id2)?.isVerified) }));',
        '    const reactions = Object.entries(((s0.reactions as Record<string, number>) || {})).map(([emoji, count]) => ({ emoji, count }));',
        '    const [crow] = await db.select().from(appSettings).where(eq(appSettings.key, "story_comments:" + id)).limit(1);',
        '    const comments = (((crow?.value as { comments?: unknown })?.comments as { authorName: string; authorAvatar: string; content: string; at: string }[]) || []);',
        '    return NextResponse.json({ ok: true, viewsCount: s0.viewsCount, viewers, reactions, comments, expiresAt: s0.expiresAt });',
        '  }',
        '',
      ].join(" ") + getAnc,
    );
    log.push("story_stats_get");
  }

  fs.writeFileSync(f, s);
}

/* ---- 2) NewsFeed: insights panel + reply box in the story footer ---- */
{
  const f = R + "/src/app/NewsFeed/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const log2 = [];
  const footerMark =
    '        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-4">';
  if (!s.includes(footerMark)) { console.error("MISS footer"); process.exit(2); }

  const panel = [
    '        {statsOpen ? (',
    '          <div className="absolute inset-x-0 bottom-0 z-30 max-h-[55%] overflow-y-auto rounded-t-3xl border-t border-white/15 bg-slate-900/95 p-4 backdrop-blur" style={{ WebkitOverflowScrolling: "touch" }}>',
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
    '                {stats.reactions.length > 0 ? (',
    '                  <div className="flex flex-wrap gap-1.5">',
    '                    {stats.reactions.map((r) => (',
    '                      <span key={r.emoji} className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-bold">',
    '                        {r.emoji} <span className="tabular-nums">{r.count}</span>',
    '                      </span>',
    '                    ))}',
    '                  </div>',
    '                ) : null}',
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
  ].join("\n");

  s = s.replace(footerMark, panel + "\n" + footerMark);
  log2.push("panel");

  const replyBox = [
    '          {!statsOpen ? (',
    '            <div className="mt-2.5 flex items-center gap-2">',
    '              <input',
    '                value={reply}',
    '                onChange={(e) => setReply(e.target.value)}',
    '                onKeyDown={(e) => e.key === "Enter" && sendReply()}',
    '                placeholder="Reply to this story…"',
    '                aria-label="Reply to this story"',
    '                className="h-11 min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 text-[12.5px] font-semibold text-white outline-none backdrop-blur placeholder:text-white/55 focus:border-white/40"',
    '              />',
    '              <button',
    '                type="button"',
    '                onClick={sendReply}',
    '                disabled={!reply.trim()}',
    '                aria-label="Send reply"',
    '                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--ft-brand)] text-white transition hover:brightness-110 active:scale-90 disabled:opacity-40"',
    '              >',
    '                <Send className="h-4 w-4" />',
    '              </button>',
    '            </div>',
    '          ) : null}',
    '',
  ].join("\n");

  const footerEnd = [
    '            </div>',
    '          </div>',
    '        </div>',
    '      </div>',
  ].join("\n");
  if (s.includes(footerEnd)) {
    s = s.replace(footerEnd, '            </div>\n' + replyBox + footerEnd.replace("            </div>\n", ""));
    log2.push("reply box");
  } else log2.push("footer end shifted");

  /* load stats when opening insights */
  s = s.replace(
    '              onClick={() => { setStatsOpen((o) => !o); if (!stats) loadStats(); }}',
    '              onClick={() => { const next = !statsOpen; setStatsOpen(next); if (next) loadStats(); }}',
  );
  /* use the GET endpoint */
  s = s.replace('"/api/feed?action=story_stats&id=" + story.id', '"/api/feed?action=story_stats_get&id=" + story.id');

  fs.writeFileSync(f, s);
  log.push("storyUI(" + log2.join(",") + ")");
}

console.log("FIX FEATURES:", log.join(" | "));
