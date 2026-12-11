import fs from "node:fs";

const f = "/tmp/orig/src/app/Profile/page.tsx";
let s = fs.readFileSync(f, "utf8");
const lines = s.split("\n");

/* find the broken media grid start */
let i = -1;
for (let k = 0; k < lines.length; k++) {
  if (lines[k].includes('<div className={"mt-2.5 grid gap-1.5 "')) { i = k; break; }
}
if (i < 0) { console.error("grid not found"); process.exit(2); }

/* find the map end marker: a line that is exactly "                                ))}" */
let j = -1;
for (let k = i; k < lines.length; k++) {
  if (lines[k].trim() === "))}") { j = k; break; }
}
if (j < 0) { console.error("map end not found"); process.exit(3); }

const newBlock = [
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
].join("\n");

lines.splice(i, j - i + 1, ...newBlock);
fs.writeFileSync(f, lines.join("\n"));
console.log("media grid repaired (lines " + (i + 1) + " to " + (j + 1) + ")");
