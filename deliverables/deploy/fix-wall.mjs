import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* ---- 1) MarketplaceSpace: relocate photo state (known fix) ---- */
{
  const f = R + "/src/app/MarketplaceSpace/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const injected = [
    '  const [photo, setPhoto] = useState("");',
    '  const [savingPhoto, setSavingPhoto] = useState(false);',
    '  useEffect(() => { if (s?.passportPhotoUrl) setPhoto(s.passportPhotoUrl); }, [s?.passportPhotoUrl]);',
    '  const savePhoto = async () => {',
    '    if (savingPhoto) return;',
    '    setSavingPhoto(true);',
    '    try {',
    '      await api("/api/spaces?action=update_photo", { method: "POST", body: JSON.stringify({ owner_id: s.ownerId, photo_url: photo }) });',
    '      notify.success("Store photo updated ✓");',
    '      detail.refetch();',
    '    } catch (err) {',
    '      notify.error((err as Error).message);',
    '    } finally {',
    '      setSavingPhoto(false);',
    '    }',
    '  };',
  ].join("\n");
  if (s.includes(injected)) {
    s = s.replace(injected + "\n", "").replace(injected, "");
    log.push("removed misplaced store-photo block");
  }
  const anchor = "  const isOwner = Boolean(me && s && me.id === s.ownerId);";
  if (s.includes(anchor) && !s.includes("const savePhoto = async () =>")) {
    const block = [
      anchor,
      "  const isAdminOwner = Boolean(meData?.isAdminOwner);",
      '  const [photo, setPhoto] = useState("");',
      '  const [savingPhoto, setSavingPhoto] = useState(false);',
      "  useEffect(() => {",
      "    if (s?.passportPhotoUrl) setPhoto(s.passportPhotoUrl);",
      "  }, [s?.passportPhotoUrl]);",
      "  const savePhoto = async () => {",
      "    if (savingPhoto || !s) return;",
      "    setSavingPhoto(true);",
      "    try {",
      '      await api("/api/spaces?action=update_photo", { method: "POST", body: JSON.stringify({ owner_id: s.ownerId, photo_url: photo }) });',
      '      notify.success("Store photo updated ✓");',
      "      detail.refetch();",
      '      const mine = await api<{ space: { passportPhotoUrl: string } | null }>("/api/spaces?action=my_space");',
      "      if (mine.space?.passportPhotoUrl) setPhoto(mine.space.passportPhotoUrl);",
      "    } catch (err) {",
      "      notify.error((err as Error).message);",
      "    } finally {",
      "      setSavingPhoto(false);",
      "    }",
      "  };",
    ].join("\n");
    s = s.replace(anchor, block);
    log.push("store-photo state placed");
  }
  if (!/import \{[^}]*useEffect[^}]*\} from "react";/.test(s)) {
    s = s.replace(/import \{([^}]*)\} from "react";/, (m, inner) => {
      const parts = inner.split(",").map((x) => x.trim()).filter(Boolean);
      if (!parts.includes("useEffect")) parts.push("useEffect");
      return "import { " + parts.join(", ") + ' } from "react";';
    });
    log.push("useEffect import");
  }
  const first = s.indexOf("  const isAdminOwner = Boolean(meData?.isAdminOwner);");
  const second = s.indexOf("  const isAdminOwner = Boolean(meData?.isAdminOwner);", first + 1);
  if (second > first) {
    s = s.slice(0, second) + s.slice(second + "  const isAdminOwner = Boolean(meData?.isAdminOwner);\n".length);
    log.push("deduped isAdminOwner");
  }
  fs.writeFileSync(f, s);
}

/* ---- 2) ChatHeads fixes (known) ---- */
{
  const f = R + "/src/components/ChatHeads.tsx";
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("import { useCallback")) {
    s = s.replace('import { useEffect, useMemo, useRef, useState } from "react";', 'import { useCallback, useEffect, useMemo, useRef, useState } from "react";');
    log.push("chatheads useCallback");
  }
  s = s.replace(
    '      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => Boolean(x) && x.unread > 0)',
    '      .filter((x): x is { conv: Conv; other: MemberInfo; unread: number } => x !== null && x.unread > 0)',
  );
  fs.writeFileSync(f, s);
  log.push("chatheads filter");
}

/* ---- 3) WALL: media uploads on the profile wall ---- */
{
  const f = R + "/src/app/Profile/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l4 = [];

  /* a) payload type: include mediaUrls on wall rows */
  s = s.replace(
    '        wall: { id: number; authorName: string; authorAvatar: string; content: string; isBirthdayWish: boolean; createdAt: string; authorVerified?: boolean }[];',
    '        wall: { id: number; authorName: string; authorAvatar: string; content: string; isBirthdayWish: boolean; createdAt: string; authorVerified?: boolean; mediaUrls?: string[] }[];',
  );
  l4.push("wall payload type");

  /* b) composer state: media list + uploading */
  s = s.replace(
    '  const [wallText, setWallText] = useState("");',
    '  const [wallText, setWallText] = useState("");\n  const [wallMedia, setWallMedia] = useState<string[]>([]);\n  const [wallUploading, setWallUploading] = useState(false);',
  );
  l4.push("composer state");

  /* c) upload handler + richer composer (photo/video buttons + previews) */
  const composerOld = [
    '                        <div className="flex-1">',
    '                          <Textarea rows={2} value={wallText} onChange={(e) => setWallText(e.target.value)} placeholder="Write something on your own wall…" />',
  ].join("\n");
  if (s.includes(composerOld)) {
    const composerNew = [
      '                        <div className="flex-1">',
      '                          <Textarea rows={2} value={wallText} onChange={(e) => setWallText(e.target.value)} placeholder="Write something on your own wall — add photos or videos too…" />',
      '',
      '                          {wallMedia.length > 0 ? (',
      '                            <div className="mt-2 flex flex-wrap gap-2">',
      '                              {wallMedia.map((url, i) => (',
      '                                <div key={url + i} className="relative h-16 w-16 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">',
      '                                  {/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? (',
      '                                    <video src={url} className="h-full w-full object-cover" muted />',
      '                                  ) : (',
      '                                    // eslint-disable-next-line @next/next/no-img-element',
      '                                    <img src={url} alt="" className="h-full w-full object-cover" />',
      '                                  )}',
      '                                  <button',
      '                                    type="button"',
      '                                    onClick={() => setWallMedia((m) => m.filter((_, idx) => idx !== i))}',
      '                                    aria-label="Remove attachment"',
      '                                    className="absolute right-0.5 top-0.5 grid h-5 w-5 cursor-pointer place-items-center rounded-full bg-slate-900/80 text-white active:scale-90"',
      '                                  >',
      '                                    <X className="h-3 w-3" />',
      '                                  </button>',
      '                                </div>',
      '                              ))}',
      '                            </div>',
      '                          ) : null}',
      '',
      '                          <div className="mt-2 flex flex-wrap items-center gap-2">',
      '                            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">',
      '                              {wallUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />}',
      '                              {wallUploading ? "Uploading…" : "Photo"}',
      '                              <input',
      '                                type="file"',
      '                                accept="image/*"',
      '                                className="hidden"',
      '                                disabled={wallUploading}',
      '                                onChange={async (e) => {',
      '                                  const file = e.target.files?.[0];',
      '                                  e.target.value = "";',
      '                                  if (!file) return;',
      '                                  setWallUploading(true);',
      '                                  try {',
      '                                    const { compressBeforeUpload } = await import("@/lib/compress");',
      '                                    const { file: toSend } = await compressBeforeUpload(file);',
      '                                    const fd = new FormData();',
      '                                    fd.append("file", toSend);',
      '                                    const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());',
      '                                    if (!up.url) throw new Error(up.error || "Upload failed");',
      '                                    setWallMedia((m) => [...m, up.url].slice(0, 6));',
      '                                    notify.success("Photo attached ✓");',
      '                                  } catch (err) {',
      '                                    notify.error((err as Error).message);',
      '                                  } finally {',
      '                                    setWallUploading(false);',
      '                                  }',
      '                                }}',
      '                              />',
      '                            </label>',
      '                            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">',
      '                              {wallUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <VideoIcon className="h-3.5 w-3.5" />}',
      '                              {wallUploading ? "Uploading…" : "Video"}',
      '                              <input',
      '                                type="file"',
      '                                accept="video/*"',
      '                                className="hidden"',
      '                                disabled={wallUploading}',
      '                                onChange={async (e) => {',
      '                                  const file = e.target.files?.[0];',
      '                                  e.target.value = "";',
      '                                  if (!file) return;',
      '                                  setWallUploading(true);',
      '                                  try {',
      '                                    const { compressBeforeUpload } = await import("@/lib/compress");',
      '                                    const { file: toSend } = await compressBeforeUpload(file);',
      '                                    const fd = new FormData();',
      '                                    fd.append("file", toSend);',
      '                                    const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());',
      '                                    if (!up.url) throw new Error(up.error || "Upload failed");',
      '                                    setWallMedia((m) => [...m, up.url].slice(0, 6));',
      '                                    notify.success("Video attached ✓");',
      '                                  } catch (err) {',
      '                                    notify.error((err as Error).message);',
      '                                  } finally {',
      '                                    setWallUploading(false);',
      '                                  }',
      '                                }}',
      '                              />',
      '                            </label>',
      '                          </div>',
    ].join("\n");
    s = s.replace(composerOld, composerNew);
    l4.push("composer UI");
  } else log.push("composer anchor shifted");

  /* d) submit includes media + allow posting with media only */
  const submitOld = '                                if (!wallText.trim()) return;\n                                await api("/api/social?action=wall", { method: "POST", body: JSON.stringify({ wall_owner_id: u.id, content: wallTe';
  if (s.includes(submitOld)) {
    s = s.replace(submitOld, '                                if (!wallText.trim() && wallMedia.length === 0) return;\n                                await api("/api/social?action=wall", { method: "POST", body: JSON.stringify({ wall_owner_id: u.id, content: wallText || "📷 Shared a photo", media_urls: wallMedia, content: wallTe');
    log.push("submit media");
  } else log.push("submit anchor shifted");

  /* e) clear media after posting */
  s = s.replace('                                setWallText("");\n                                notify.success("Wall post added");', '                                setWallText("");\n                                setWallMedia([]);\n                                notify.success("Wall post added");');
  log.push("clear after post");

  /* f) render media on wall posts (grid) + lightbox */
  const renderOld = '                            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{w.content}</p>\n                          </div>\n                        </div>\n                      </div>';
  if (s.includes(renderOld)) {
    s = s.replace(renderOld, [
      '                            {w.content ? <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{w.content}</p> : null}',
      '                            {w.mediaUrls?.length ? (',
      '                              <div className={"mt-2.5 grid gap-1.5 " + (w.mediaUrls.length > 1 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1")}>',
      '                                {w.mediaUrls.map((url, i) => (',
      '                                  /\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? (',
      '                                        <video key={url + i} src={url} controls playsInline className="max-h-72 w-full rounded-xl bg-black object-cover" />',
      '                                      ) : (',
      '                                        // eslint-disable-next-line @next/next/no-img-element',
      '                                        <img',
      '                                          key={url + i}',
      '                                          src={url}',
      '                                          alt=""',
      '                                          loading="lazy"',
      '                                          onClick={() => setPhotoLightbox(url)}',
      '                                          className="max-h-72 w-full cursor-zoom-in rounded-xl object-cover"',
      '                                        />',
      '                                      )}',
      '                                ))}',
      '                              </div>',
      '                            ) : null}',
      '                          </div>',
      '                        </div>',
      '                      </div>',
    ].join("\n"));
    l4.push("wall media render");
  } else log.push("render anchor shifted");

  /* g) imports: X, Loader2, ImageIcon, VideoIcon */
  s = s.replace(
    /import \{\n(\s+)MapPin,/,
    'import {\n$1  X, Loader2, Image as ImageIcon, Video as VideoIcon,\n$1MapPin,',
  );
  if (!s.includes("Video as VideoIcon")) {
    /* fallback: append to lucide import */
    s = s.replace(/} from "lucide-react";/, "  X,\n  Loader2,\n  Image as ImageIcon,\n  Video as VideoIcon,\n} from \"lucide-react\";");
    log.push("lucide fallback");
  }
  l4.push("icons");

  /* h) Media tab: fix broken files + include wall media */
  const mediaOld = s.match(/\{tab === "media" && \([\s\S]*?\)\}\n/);
  if (mediaOld) {
    const mediaNew = [
      '              {tab === "media" && (',
      '                <div className="space-y-4">',
      '                  {/* all media this member posted — posts + wall — with graceful fallbacks */}',
      '                  {(() => {',
      '                    type MediaItem = { url: string; kind: "image" | "video"; source: string; href: string };',
      '                    const fromPosts: MediaItem[] = (posts.data?.posts || [])',
      '                      .flatMap((post) => (post.mediaUrls || []).map((url) => ({',
      '                        url,',
      '                        kind: (/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) || post.mediaType === "video" ? "video" : "image") as "image" | "video",',
      '                        source: "Post",',
      '                        href: "/PostDetail?id=" + post.id,',
      '                      })));',
      '                    const fromWall: MediaItem[] = (profile.data?.wall || [])',
      '                      .flatMap((w) => (w.mediaUrls || []).map((url) => ({',
      '                        url,',
      '                        kind: (/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? "video" : "image") as "image" | "video",',
      '                        source: "Wall",',
      '                        href: "",',
      '                      })));',
      '                    const all = [...fromPosts, ...fromWall].filter((m) => m.url);',
      '                    if (all.length === 0) {',
      '                      return (',
      '                        <EmptyState title="No media yet" hint="Photos and videos this member posts on their wall or feed appear here." />',
      '                      );',
      '                    }',
      '                    return (',
      '                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">',
      '                        {all.map((m, i) => (',
      '                          <div key={m.url + i} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">',
      '                            {m.kind === "video" ? (',
      '                              <video src={m.url} controls playsInline preload="metadata" className="h-40 w-full bg-black object-cover sm:h-44" />',
      '                            ) : (',
      '                              // eslint-disable-next-line @next/next/no-img-element',
      '                              <img',
      '                                src={m.url}',
      '                                alt=""',
      '                                loading="lazy"',
      '                                onError={(e) => {',
      '                                  const el = e.currentTarget;',
      '                                  el.style.display = "none";',
      '                                  const parent = el.parentElement;',
      '                                  if (parent && !parent.querySelector("[data-fallback]")) {',
      '                                    const fb = document.createElement("div");',
      '                                    fb.setAttribute("data-fallback", "1");',
      '                                    fb.className = "grid h-40 w-full place-items-center bg-slate-200 text-[11px] font-bold text-slate-400 dark:bg-slate-700 sm:h-44";',
      '                                    fb.textContent = "Media unavailable";',
      '                                    parent.appendChild(fb);',
      '                                  }',
      '                                }}',
      '                                onClick={() => setPhotoLightbox(m.url)}',
      '                                className="h-40 w-full cursor-zoom-in object-cover transition duration-300 group-hover:scale-[1.03] sm:h-44"',
      '                              />',
      '                            )}',
      '                            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/75 px-2 py-0.5 text-[9.5px] font-extrabold text-white backdrop-blur">',
      '                              {m.source}',
      '                            </span>',
      '                          </div>',
      '                        ))}',
      '                      </div>',
      '                    );',
      '                  })()}',
      '                </div>',
      '              )}\n',
    ].join("\n");
    s = s.replace(mediaOld[0], mediaNew);
    l4.push("media tab rebuilt");
  } else log.push("media tab anchor shifted");

  fs.writeFileSync(f, s);
  log.push("profile wall media done");
}

/* ---- 4) social API: allow media-only wall posts ---- */
{
  const f = R + "/src/app/api/social/route.ts";
  let s = fs.readFileSync(f, "utf8");
  const oldIns = '    const [row] = await db.insert(wallPosts).values({\n      wallOwnerId: Number(body.wall_owner_id), authorId: me.id, authorName: me.fullName,\n      authorAvatar: me.avatarUrl || "", authorVerified: me.isVerified, content: body.content,';
  if (s.includes(oldIns)) {
    s = s.replace(oldIns, '    const mediaList = (body.media_urls as string[]) || [];\n    const wallContent = (body.content || "").trim() || (mediaList.length ? "📷 Shared a photo" : "");\n    if (!wallContent) return NextResponse.json({ error: "Write something or attach a photo." }, { status: 400 });\n    const [row] = await db.insert(wallPosts).values({\n      wallOwnerId: Number(body.wall_owner_id), authorId: me.id, authorName: me.fullName,\n      authorAvatar: me.avatarUrl || "", authorVerified: me.isVerified, content: wallContent,\n      mediaUrls: mediaList,');
    log.push("wall api media");
  } else log.push("wall api anchor shifted");
  fs.writeFileSync(f, s);
}

console.log("WALL FIX:", log.join(" | "));
