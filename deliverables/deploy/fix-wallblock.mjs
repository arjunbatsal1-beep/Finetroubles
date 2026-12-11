import fs from "node:fs";

/**
 * Rebuilds the wall-post render block in Profile/page.tsx from a known-good
 * template (the file was corrupted by a bad splice).
 */

const f = "/tmp/orig/src/app/Profile/page.tsx";
let s = fs.readFileSync(f, "utf8");

/* Detect corruption: single-character lines inside the wall map */
const lines = s.split("\n");
let corrupt = false;
for (let k = 0; k < lines.length; k++) {
  if (lines[k].trim() === "w" && lines[k + 1] !== undefined && lines[k + 1].trim() === "m") {
    corrupt = true;
    break;
  }
}

if (corrupt) {
  console.error("FILE CORRUPTED — restoring from pristine deployment and re-applying");
  process.exit(10);
}

/* Locate the wall map block */
const startMarker = "                    (profile.data?.wall || []).map((w) => (";
const start = s.indexOf(startMarker);
if (start < 0) { console.error("wall map not found"); process.exit(2); }

const endMarker = "                    ))\n";
const end = s.indexOf(endMarker, start);
if (end < 0) { console.error("wall map end not found"); process.exit(3); }

const mediaGrid = [
  '                            {w.mediaUrls?.length ? (',
  '                              <div className={"mt-2.5 grid gap-1.5 " + (w.mediaUrls.length > 1 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1")}>',
  "                                {w.mediaUrls.map((url, i) =>",
  "                                  /\\.(mp4|webm|mov|m4v)(\\?|$)/i.test(url) ? (",
  '                                    <video key={url + i} src={url} controls playsInline className="max-h-72 w-full rounded-xl bg-black object-cover" />',
  "                                  ) : (",
  "                                    // eslint-disable-next-line @next/next/no-img-element",
  "                                    <img",
  "                                      key={url + i}",
  "                                      src={url}",
  '                                      alt=""',
  '                                      loading="lazy"',
  "                                      onClick={() => setPhotoLightbox(url)}",
  '                                      className="max-h-72 w-full cursor-zoom-in rounded-xl object-cover"',
  "                                    />",
  "                                  )",
  "                                )}",
  "                              </div>",
  "                            ) : null}",
].join("\n");

const rebuilt = [
  "                    (profile.data?.wall || []).map((w) => (",
  '                      <div key={w.id} className="card p-4">',
  '                        <div className="flex items-start gap-3">',
  '                          <Avatar name={w.authorName} src={w.authorAvatar || undefined} size={38} verified={w.authorVerified} />',
  '                          <div className="min-w-0 flex-1">',
  '                            <div className="flex flex-wrap items-center gap-2">',
  '                              <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">{w.authorName}</p>',
  '                              {w.isBirthdayWish && <Badge tone="rose">🎂 Birthday wish</Badge>}',
  '                              <span className="text-[10px] text-slate-400">{timeAgo(w.createdAt)}</span>',
  "                            </div>",
  '                            {w.content ? <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{w.content}</p> : null}',
  mediaGrid,
  "                          </div>",
  "                        </div>",
  "                      </div>",
  "                    ))",
].join("\n");

s = s.slice(0, start) + rebuilt + "\n" + s.slice(end + endMarker.length);
fs.writeFileSync(f, s);
console.log("wall render block rebuilt cleanly");
