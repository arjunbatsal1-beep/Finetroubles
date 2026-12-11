import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* 1) GameCarRace: fix corrupt colour literal */
{
  const f = R + "/src/app/GameCarRace/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const lines = s.split("\n");
  for (let k = 0; k < lines.length; k++) {
    if (lines[k].includes("ctx.fillStyle") && !lines[k].includes('"') && /#[0-9a-fA-F]/.test(lines[k])) {
      lines[k] = '        ctx.fillStyle = "#2b2f36";';
      log.push("carRace colour");
      break;
    }
  }
  fs.writeFileSync(f, lines.join("\n"));
}

/* 2) ProductDetail: normalise lucide */
{
  const f = R + "/src/app/ProductDetail/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const m = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
  if (m) {
    const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    const uniq = [...new Set(names)];
    s = s.replace(m[0], "import {\n  " + uniq.join(",\n  ") + ",\n} from \"lucide-react\";");
    fs.writeFileSync(f, s);
    log.push("PD lucide");
  }
}

/* 3) Profile: fetch pristine then re-apply wall media */
const tree = JSON.parse(fs.readFileSync("/tmp/tree.json", "utf8"));
const roots = Array.isArray(tree) ? tree : tree.files || [];
const files = [];
(function walk(ns, p) {
  for (const n of ns || []) {
    const q = p ? p + "/" + n.name : n.name;
    if (n.type === "directory") { if (p === "" && n.name === "out") continue; walk(n.children, q); }
    else files.push({ path: q, uid: n.uid || n.id });
  }
})(roots, "");
const hit = files.find((f) => f.path === "src/src/app/Profile/page.tsx" || f.path.endsWith("src/app/Profile/page.tsx"));
if (!hit) { console.error("MISS profile"); process.exit(3); }

const env = fs.readFileSync("/tmp/ft-secrets.env", "utf8");
const TOKEN = (env.match(/VERCEL_TOKEN=(.*)/) || [])[1].trim();

const resp = await fetch("https://api.vercel.com/v7/deployments/dpl_JAcar5aDWwVdPUuPMVMfpsJXR8aj/files/" + hit.uid, {
  headers: { Authorization: "Bearer " + TOKEN },
});
const j = await resp.json();
let s = Buffer.from(j.data || "", "base64").toString("utf8");
log.push("profile pristine");

s = s.replace(
  '        wall: { id: number; authorName: string; authorAvatar: string; content: string; isBirthdayWish: boolean; createdAt: string; authorVerified?: boolean }[];',
  '        wall: { id: number; authorName: string; authorAvatar: string; content: string; isBirthdayWish: boolean; createdAt: string; authorVerified?: boolean; mediaUrls?: string[] }[];',
);
s = s.replace(
  '  const [wallText, setWallText] = useState("");',
  '  const [wallText, setWallText] = useState("");\n  const [wallMedia, setWallMedia] = useState<string[]>([]);\n  const [wallUploading, setWallUploading] = useState(false);',
);

const cOld = '                          <Textarea rows={2} value={wallText} onChange={(e) => setWallText(e.target.value)} placeholder="Write something on your own wall…" />';
if (s.includes(cOld)) {
  const L = [];
  L.push('                          <Textarea rows={2} value={wallText} onChange={(e) => setWallText(e.target.value)} placeholder="Write something on your own wall — add photos or videos too…" />');
  L.push('                          {wallMedia.length > 0 ? (');
  L.push('                            <div className="mt-2 flex flex-wrap gap-2">');
  L.push('                              {wallMedia.map((url, i) => (');
  L.push('                                <div key={url + i} className="relative h-16 w-16 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">');
  L.push('                                  {/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? (');
  L.push('                                    <video src={url} className="h-full w-full object-cover" muted />');
  L.push('                                  ) : (');
  L.push('                                    // eslint-disable-next-line @next/next/no-img-element');
  L.push('                                    <img src={url} alt="" className="h-full w-full object-cover" />');
  L.push('                                  )}');
  L.push('                                  <button type="button" onClick={() => setWallMedia((m) => m.filter((_, idx) => idx !== i))} aria-label="Remove attachment" className="absolute right-0.5 top-0.5 grid h-5 w-5 cursor-pointer place-items-center rounded-full bg-slate-900/80 text-white active:scale-90"><X className="h-3 w-3" /></button>');
  L.push('                                </div>');
  L.push('                              ))}');
  L.push('                            </div>');
  L.push('                          ) : null}');
  L.push('                          <div className="mt-2 flex flex-wrap items-center gap-2">');
  L.push('                            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">');
  L.push('                              {wallUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5" />} {wallUploading ? "Uploading…" : "Photo"}');
  L.push('                              <input type="file" accept="image/*" className="hidden" disabled={wallUploading} onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setWallUploading(true); try { const { compressBeforeUpload } = await import("@/lib/compress"); const { file: toSend } = await compressBeforeUpload(file); const fd = new FormData(); fd.append("file", toSend); const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json()); if (!up.url) throw new Error(up.error || "Upload failed"); setWallMedia((m) => [...m, up.url].slice(0, 6)); notify.success("Photo attached ✓"); } catch (err) { notify.error((err as Error).message); } finally { setWallUploading(false); } }} />');
  L.push('                            </label>');
  L.push('                            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">');
  L.push('                              {wallUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <VideoIcon className="h-3.5 w-3.5" />} {wallUploading ? "Uploading…" : "Video"}');
  L.push('                              <input type="file" accept="video/*" className="hidden" disabled={wallUploading} onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setWallUploading(true); try { const { compressBeforeUpload } = await import("@/lib/compress"); const { file: toSend } = await compressBeforeUpload(file); const fd = new FormData(); fd.append("file", toSend); const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json()); if (!up.url) throw new Error(up.error || "Upload failed"); setWallMedia((m) => [...m, up.url].slice(0, 6)); notify.success("Video attached ✓"); } catch (err) { notify.error((err as Error).message); } finally { setWallUploading(false); } }} />');
  L.push('                            </label>');
  L.push('                          </div>');
  s = s.replace(cOld, L.join("\n"));
  log.push("composer UI");
}

s = s.replace(
  /if \(!wallText\.trim\(\)\) return;\n(\s*)await api\("\/api\/social\?action=wall", \{ method: "POST", body: JSON\.stringify\(\{ wall_owner_id: u\.id, content: wallText \}\}\);/,
  'if (!wallText.trim() && wallMedia.length === 0) return;\n$1await api("/api/social?action=wall", { method: "POST", body: JSON.stringify({ wall_owner_id: u.id, content: wallText || "📷 Shared a photo", media_urls: wallMedia }) });',
);
s = s.replace('setWallText("");\n                                notify.success("Wall post added");', 'setWallText("");\n                                setWallMedia([]);\n                                notify.success("Wall post added");');

const rOld = '                            <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{w.content}</p>\n                          </div>\n                        </div>\n                      </div>';
if (s.includes(rOld)) {
  const L2 = [];
  L2.push('                            {w.content ? <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{w.content}</p> : null}');
  L2.push('                            {w.mediaUrls?.length ? (');
  L2.push('                              <div className={"mt-2.5 grid gap-1.5 " + (w.mediaUrls.length > 1 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1")}>');
  L2.push('                                {w.mediaUrls.map((url, i) =>');
  L2.push('                                  /\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? (');
  L2.push('                                    <video key={url + i} src={url} controls playsInline className="max-h-72 w-full rounded-xl bg-black object-cover" />');
  L2.push('                                  ) : (');
  L2.push('                                    // eslint-disable-next-line @next/next/no-img-element');
  L2.push('                                    <img key={url + i} src={url} alt="" loading="lazy" onClick={() => setPhotoLightbox(url)} className="max-h-72 w-full cursor-zoom-in rounded-xl object-cover" />');
  L2.push('                                  )');
  L2.push('                                )}');
  L2.push('                              </div>');
  L2.push('                            ) : null}');
  L2.push('                          </div>');
  L2.push('                        </div>');
  L2.push('                      </div>');
  s = s.replace(rOld, L2.join("\n"));
  log.push("wall media render");
}

const mOld = s.match(/\{tab === "media" && \([\s\S]*?\n\s*\)\}\n/);
if (mOld) {
  const L3 = [];
  L3.push('              {tab === "media" && (');
  L3.push('                <div className="space-y-4">');
  L3.push('                  {(() => {');
  L3.push('                    const fromPosts = (posts.data?.posts || []).flatMap((post) => (post.mediaUrls || []).map((url) => ({ url, kind: (/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) || post.mediaType === "video" ? "video" : "image"), source: "Post" })));');
  L3.push('                    const fromWall = (profile.data?.wall || []).flatMap((w) => (w.mediaUrls || []).map((url) => ({ url, kind: (/\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? "video" : "image"), source: "Wall" })));');
  L3.push('                    const all = [...fromPosts, ...fromWall].filter((m) => m.url);');
  L3.push('                    if (all.length === 0) return <EmptyState title="No media yet" hint="Photos and videos this member posts on their wall or feed appear here." />;');
  L3.push('                    return (');
  L3.push('                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">');
  L3.push('                        {all.map((m, i) => (');
  L3.push('                          <div key={m.url + i} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">');
  L3.push('                            {m.kind === "video" ? (');
  L3.push('                              <video src={m.url} controls playsInline preload="metadata" className="h-40 w-full bg-black object-cover sm:h-44" />');
  L3.push('                            ) : (');
  L3.push('                              // eslint-disable-next-line @next/next/no-img-element');
  L3.push('                              <img src={m.url} alt="" loading="lazy" onError={(e) => { const el = e.currentTarget; el.style.display = "none"; const parent = el.parentElement; if (parent && !parent.querySelector("[data-fallback]")) { const fb = document.createElement("div"); fb.setAttribute("data-fallback", "1"); fb.className = "grid h-40 w-full place-items-center bg-slate-200 text-[11px] font-bold text-slate-400 dark:bg-slate-700 sm:h-44"; fb.textContent = "Media unavailable"; parent.appendChild(fb); } }} onClick={() => setPhotoLightbox(m.url)} className="h-40 w-full cursor-zoom-in object-cover transition duration-300 group-hover:scale-[1.03] sm:h-44" />');
  L3.push('                            )}');
  L3.push('                            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/75 px-2 py-0.5 text-[9.5px] font-extrabold text-white backdrop-blur">{m.source}</span>');
  L3.push('                          </div>');
  L3.push('                        ))}');
  L3.push('                      </div>');
  L3.push('                    );');
  L3.push('                  })()}');
  L3.push('                </div>');
  L3.push('              )}\n');
  s = s.replace(mOld[0], L3.join("\n"));
  log.push("media tab rebuilt");
}

const lm = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
if (lm) {
  const names = lm[1].split(",").map((x) => x.trim()).filter(Boolean);
  let ch = false;
  for (const n of ["X", "Loader2", "Image as ImageIcon", "Video as VideoIcon"]) {
    if (!names.includes(n)) { names.push(n); ch = true; }
  }
  if (ch) { s = s.replace(lm[0], "import {\n  " + [...new Set(names)].join(",\n  ") + ",\n} from \"lucide-react\";"); }
}

fs.writeFileSync(R + "/src/app/Profile/page.tsx", s);
log.push("profile re-applied");

console.log("REPAIR FINAL:", log.join(" | "));
