import fs from "node:fs";

const f = "/tmp/orig/src/app/AdminPanel/page.tsx";
let s = fs.readFileSync(f, "utf8");

const bad = [
  '          <div className="flex items-end gap-2">',
  '            {!recording ? (',
  "",
  '            ) : (',
  "",
  '            )}',
  "          </div>",
].join("\n");
if (!s.includes(bad)) { console.error("MISS ternary"); process.exit(2); }

const good = [
  '          <div className="flex items-end gap-2">',
  '            <label className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-[12.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">',
  '              <Upload className="h-4 w-4" /> Upload a voice clip',
  '              <input',
  '                type="file"',
  '                accept="audio/*"',
  '                className="hidden"',
  '                onChange={async (e) => {',
  "                  const file = e.target.files?.[0];",
  '                  e.target.value = "";',
  "                  if (!file) return;",
  "                  try {",
  '                    const { compressBeforeUpload } = await import("@/lib/compress");',
  "                    const { file: toSend } = await compressBeforeUpload(file);",
  "                    const fd = new FormData();",
  '                    fd.append("file", toSend);',
  '                    notify.info("Uploading voice clip…");',
  '                    const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());',
  '                    if (!up.url) throw new Error(up.error || "Upload failed");',
  "                    const next: VoiceClip = {",
  '                      id: "clip-" + Date.now(),',
  '                      label: clipLabel || "Clip",',
  "                      url: up.url,",
  '                      keywords: (clipLabel || "clip").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean),',
  "                    };",
  '                    await api("/api/bot", {',
  '                      method: "POST",',
  '                      body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips: [...clips, next], enabled: voiceEnabled }),',
  "                    });",
  "                    setClips((c) => [...c, next]);",
  '                    notify.success("Voice clip uploaded — Flowy can now speak with it!");',
  "                  } catch (err) {",
  "                    notify.error((err as Error).message);",
  "                  }",
  "                }}",
  "              />",
  "            </label>",
  "          </div>",
].join("\n");

s = s.replace(bad, good);

const m = s.match(/import \{([\s\S]*?)\} from "lucide-react";/);
if (m && !m[1].includes("Upload")) {
  const names = m[1].split(",").map((x) => x.trim()).filter(Boolean);
  names.push("Upload");
  s = s.replace(m[0], "import {\n  " + [...new Set(names)].join(",\n  ") + ",\n} from \"lucide-react\";");
}

fs.writeFileSync(f, s);
console.log("admin voice upload repaired");
