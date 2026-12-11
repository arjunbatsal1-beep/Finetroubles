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

const FS_STUDIO = String.raw`
function FlowyStudio({ creds }: { creds: Creds }) {
  type VoiceClip = { id: string; label: string; url: string; keywords: string[] };
  const [name, setName] = useState("Flowy");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [voiceId, setVoiceId] = useState("Microsoft Aria");
  const [greeting, setGreeting] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [clips, setClips] = useState<VoiceClip[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [recording, setRecording] = useState(false);
  const [clipLabel, setClipLabel] = useState("Greeting");
  const [recSecs, setRecSecs] = useState(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<{ config: { welcomeGreeting?: string }; personas: { vanessa: { name: string; avatarUrl: string; voiceId: string } } }>(
        \`/api/bot?action=dashboard&\${q(creds)}\`,
      );
      setName(d.personas?.vanessa?.name || "Flowy");
      setAvatarUrl(d.personas?.vanessa?.avatarUrl || "");
      setVoiceId(d.personas?.vanessa?.voiceId || "Microsoft Aria");
      setGreeting(d.config?.welcomeGreeting || "");
    } catch {}
    try {
      const v = await api<{ clips: VoiceClip[]; enabled: boolean }>("/api/bot?action=flowy_voice_get");
      setClips(v.clips || []);
      setVoiceEnabled(v.enabled !== false);
    } catch {}
    setLoading(false);
  }, [creds.admin_user, creds.admin_password]);

  useEffect(() => { void load(); }, [load]);

  const saveIdentity = async () => {
    setBusy(true);
    try {
      const dash = await api<{ personas: { vanessa: Record<string, unknown> }; config: Record<string, unknown> }>(\`/api/bot?action=dashboard&\${q(creds)}\`);
      await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "persona_save", personas: { ...dash.personas, vanessa: { ...dash.personas.vanessa, name, avatarUrl, voiceId } } }) });
      await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "config_save", config: { ...dash.config, welcomeGreeting: greeting } }) });
      notify.success("Flowy's name, avatar, voice & welcome message saved!");
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const startRec = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return notify.error("Recording is not supported on this browser.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        if (blob.size < 900) return notify.error("Recording was too short — hold and speak clearly.");
        try {
          const { compressBeforeUpload } = await import("@/lib/compress");
          const { file } = await compressBeforeUpload(new File([blob], \`flowy-\${Date.now()}.webm\`, { type: "audio/webm" }));
          const fd = new FormData();
          fd.append("file", file);
          const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());
          if (!up.url) throw new Error(up.error || "Upload failed");
          const next: VoiceClip = { id: \`clip-\${Date.now()}\`, label: clipLabel || "Clip", url: up.url, keywords: (clipLabel || "clip").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean) };
          await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips: [...clips, next], enabled: voiceEnabled }) });
          setClips((c) => [...c, next]);
          notify.success("Real voice clip saved — Flowy will speak with your recorded voice!");
        } catch (err) {
          notify.error((err as Error).message);
        }
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setRecSecs(0);
      timerRef.current = setInterval(() => setRecSecs((s) => s + 1), 1000);
      notify.info("Recording… tap Stop when done");
    } catch {
      notify.error("Microphone permission was declined.");
    }
  };

  const stopRec = () => { try { recRef.current?.stop(); } catch {} };

  const removeClip = async (id: string) => {
    const next = clips.filter((c) => c.id !== id);
    setClips(next);
    try { await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips: next, enabled: voiceEnabled }) }); notify.success("Clip removed"); } catch {}
  };

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <SectionLabel>Flowy — Voice Concierge identity</SectionLabel>
        <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
          Flowy is the app-wide voice AI carrying Vanessa's customer-care duties. Only admins can change these details;
          every member sees the updated name, avatar and welcome message instantly.
        </p>
        {loading ? (
          <div className="mt-4"><SkeletonList rows={2} /></div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <Field label="Display name (what members see)">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Flowy" maxLength={24} />
            </Field>
            <Field label="Avatar — upload a photo or paste a URL">
              <FileUploadInput value={avatarUrl} onChange={(url) => setAvatarUrl(url)} label="Upload Flowy avatar from device" accept="image/*" allowUrl />
              <div className="mt-2">
                <Input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="…or paste an image URL" />
              </div>
            </Field>
            <Field label="Voice used for speaking (device fallback)">
              <Select value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
                <option value="Microsoft Aria">Microsoft Aria (natural female)</option>
                <option value="Microsoft Jenny">Microsoft Jenny (female)</option>
                <option value="Microsoft Guy">Microsoft Guy (male)</option>
              </Select>
            </Field>
            <Field label="Welcome message (spoken + shown when Flowy opens)">
              <Textarea rows={3} value={greeting} onChange={(e) => setGreeting(e.target.value)} placeholder="Hello! I'm Flowy, your Finetroubles concierge…" />
            </Field>
            <Button loading={busy} onClick={saveIdentity}>
              <Check className="h-4 w-4" /> Save Flowy settings
            </Button>
          </div>
        )}
      </div>

      <div className="card p-5">
        <SectionLabel>Real human voice — record your own (voice cloning)</SectionLabel>
        <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
          Record short clips in your own voice. Flowy plays your <strong>real recorded voice</strong> when a member's
          question matches a clip, and falls back to a natural device voice otherwise. Add an ElevenLabs API key in
          Vercel to make Flowy speak <em>any</em> sentence with your cloned voice.
        </p>
        <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3 dark:border-slate-800">
          <span className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">Use my recorded voice clips</span>
          <input type="checkbox" checked={voiceEnabled} onChange={async (e) => { setVoiceEnabled(e.target.checked); await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips, enabled: e.target.checked }) }).catch(() => {}); }} className="h-5 w-5 cursor-pointer accent-sky-500" />
        </label>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="What is this clip for?">
            <Select value={clipLabel} onChange={(e) => setClipLabel(e.target.value)}>
              <option value="Greeting">Greeting / hello</option>
              <option value="Payments">How payments work</option>
              <option value="Marketplace">Marketplace &amp; spaces</option>
              <option value="Cart">Cart &amp; checkout</option>
              <option value="Help">Help &amp; support</option>
              <option value="Thanks">Thank you</option>
            </Select>
          </Field>
          <div className="flex items-end gap-2">
            {!recording ? (
              <Button className="flex-1" onClick={startRec}><Mic className="h-4 w-4" /> Record clip</Button>
            ) : (
              <Button variant="danger" className="flex-1" onClick={stopRec}><Square className="h-4 w-4" /> Stop ({recSecs}s)</Button>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {clips.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-3 text-[12px] text-slate-500 dark:bg-slate-800 dark:text-slate-300">No voice clips yet — record your first one above (5–20 seconds works best).</p>
          ) : (
            clips.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-100 p-2.5 dark:border-slate-800">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-50 text-sky-600"><Mic className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">{c.label}</p>
                  <p className="truncate text-[10.5px] text-slate-400">{c.url}</p>
                </div>
                <audio src={c.url} controls className="h-9 max-w-[46%]" />
                <button type="button" onClick={() => removeClip(c.id)} aria-label="Delete clip" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500 active:scale-90">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
`;




/* ========== 1) copy staged files ========== */
copy("MarketplaceExperience.tsx", "src/components/marketplace/MarketplaceExperience.tsx");
copy("PaymentAccordion.tsx", "src/components/payments/PaymentAccordion.tsx");
copy("ChatHeads.tsx", "src/components/ChatHeads.tsx");
copy("compress.ts", "src/lib/compress.ts");
copy("FlowyWidget.tsx", "src/components/flowy/FlowyWidget.tsx");
copy("flowyBrain.ts", "src/lib/flowy/flowyBrain.ts");
copy("flowy-voice-route.ts", "src/app/api/flowy/voice/route.ts");
copy("PresenceBar.tsx", "src/components/PresenceBar.tsx");
copy("MemberSearchPanel.tsx", "src/components/MemberSearchPanel.tsx");
log.push("staged files copied");

/* ========== 2) Marketplace route swap (keep original named exports) ========== */
const oldPage = fs.readFileSync(path.join(R, "src/app/Marketplace/page.tsx"), "utf8");
fs.writeFileSync(path.join(R, "src/app/Marketplace/OriginalMarketplacePage.tsx"), oldPage);
fs.writeFileSync(
  path.join(R, "src/app/Marketplace/page.tsx"),
  `"use client";

// Rebuilt Marketplace experience (published into the main app).
// The original page module is preserved for its shared exports (Item type used by /ProductDetail).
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
`
);
log.push("marketplace route swapped");

/* ========== 3) PaymentAccordion across payment sections ========== */

/* --- CART: replace inline method list with accordion --- */
{
  const f = path.join(R, "src/app/Cart/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("PaymentAccordion")) {
    s = s.replace('import { api, fmtMoney } from "@/lib/api";', 'import { api, fmtMoney } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
    s = s.replace('import type { PaymentMethodConfig } from "@/lib/siteContent";\n', "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{\(payments\.data\?\.methods \|\| \[\]\)\.map\(\(m\) => \([\s\S]*?\n\s*\)\)\}/);
    must(a, "cart methods block");
    s = s.replace(a[0], '<PaymentAccordion methods={payments.data?.methods || []} amountLabel={fmtMoney(total)} slipUrl={receipt} onSlipChange={setReceipt} />');
    fs.writeFileSync(f, s);
    log.push("cart accordion");
  } else log.push("cart accordion ok");
}

/* --- MARKETPLACE original page is preserved but unused; no change needed --- */

/* --- PRODUCT DETAIL: accordion + keep receipt field --- */
{
  const f = path.join(R, "src/app/ProductDetail/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("PaymentAccordion")) {
    s = s.replace('import { api, fmtCoins, fmtMoney } from "@/lib/api";', 'import { api, fmtCoins, fmtMoney } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
    s = s.replace('import type { PaymentMethodConfig } from "@/lib/siteContent";\n', "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{\(payments\.data\?\.methods \|\| \[\]\)\.map\(\(m\) => \([\s\S]*?\n\s*\)\)\}/);
    if (a) {
      s = s.replace(a[0], '<PaymentAccordion methods={payments.data?.methods || []} amountLabel={item ? fmtMoney(item.price, item.currency) : ""} slipUrl={receipt} onSlipChange={setReceipt} />');
      log.push("product accordion");
    } else log.push("product anchor shifted");
    fs.writeFileSync(f, s);
  } else log.push("product accordion ok");
}

/* --- VERIFICATION: accordion --- */
{
  const f = path.join(R, "src/app/Verification/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("PaymentAccordion")) {
    s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
    s = s.replace('import type { PaymentMethodConfig } from "@/lib/siteContent";\n', "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{\(payments\.data\?\.methods \|\| \[\]\)\.map\(\(m\) => \([\s\S]*?\n\s*\)\)\}/);
    if (a) {
      s = s.replace(a[0], '<PaymentAccordion methods={payments.data?.methods || []} />');
      log.push("verification accordion");
    } else log.push("verification anchor shifted");
    fs.writeFileSync(f, s);
  } else log.push("verification accordion ok");
}

/* --- DONATE: accordion (keeps its own slip upload below) --- */
{
  const f = path.join(R, "src/app/Donate/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("PaymentAccordion")) {
    s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
    s = s.replace('import type { PaymentMethodConfig } from "@/lib/siteContent";\n', "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{methods\.map\(\(m\) => \{[\s\S]*?\n\s*\)\)\}/);
    if (a) {
      s = s.replace(a[0], '<PaymentAccordion\n                    methods={methods}\n                    amountLabel={amount ? fmtCoins(amount) + " coins" : ""}\n                    slipUrl={receipt}\n                    onSlipChange={setReceipt}\n                  />');
      log.push("donate accordion");
    } else log.push("donate anchor shifted");
    fs.writeFileSync(f, s);
  } else log.push("donate accordion ok");
}

/* --- COIN SHOP: accordion --- */
{
  const f = path.join(R, "src/app/CoinShop/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("PaymentAccordion") && s.includes("payments.data?.methods")) {
    s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
    s = s.replace('import type { PaymentMethodConfig } from "@/lib/siteContent";\n', "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{\(payments\.data\?\.methods \|\| \[\]\)\.map\(\(m\) => \([\s\S]*?\n\s*\)\)\}/);
    if (a) {
      s = s.replace(a[0], '<PaymentAccordion methods={payments.data?.methods || []} />');
      log.push("coinshop accordion");
    } else log.push("coinshop anchor shifted");
    fs.writeFileSync(f, s);
  } else log.push("coinshop ok");
}

/* --- MARKETPLACE SPACE: accordion --- */
{
  const f = path.join(R, "src/app/MarketplaceSpace/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("PaymentAccordion") && s.includes("payments")) {
    s = s.replace('import { api } from "@/lib/api";', 'import { api } from "@/lib/api";\nimport PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";');
    s = s.replace('import type { PaymentMethodConfig } from "@/lib/siteContent";\n', "");
    s = s.split("PaymentMethodConfig[]").join("PaymentMethod[]");
    const a = s.match(/\{\(payments\.data\?\.methods \|\| \[\]\)\.map\(\(m\) => \([\s\S]*?\n\s*\)\)\}/);
    if (a) {
      s = s.replace(a[0], '<PaymentAccordion methods={payments.data?.methods || []} slipUrl={receipt} onSlipChange={setReceipt} />');
      log.push("space accordion");
    } else log.push("space anchor shifted");
    fs.writeFileSync(f, s);
  } else log.push("space page ok");
}

/* ========== 4) re-apply every prior feature ========== */

/* themes */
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

/* upload 200MB */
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

/* compression + modal dvh in ui.tsx */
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

/* chat API: live avatars, presence, buzz, seen, 2-way block */
{
  const f = path.join(R, "src/app/api/chat/route.ts");
  let s = fs.readFileSync(f, "utf8");
  const l2 = [];
  const convA = '  if (action === "conversations") {\n    const rows = await db.select().from(conversations).where(sql`${conversations.participants} @> ${JSON.stringify([me.id])}`).orderBy(desc(conversations.lastMessageTime)).limit(40);\n    return NextResponse.json({ conversations: rows });\n  }';
  if (s.includes(convA) && !s.includes("participantsInfo")) {
    s = s.replace(convA, [
      '  if (action === "conversations") {',
      '    const rows = await db.select().from(conversations).where(sql`${conversations.participants} @> ${JSON.stringify([me.id])}`).orderBy(desc(conversations.lastMessageTime)).limit(40);',
      '    // Always resolve names/avatars from the users table so every member sees the CORRECT photo.',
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

/* bot API: flowy voice */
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

/* providers: Flowy + ChatHeads replace Vanessa */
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

/* profile v2 + newsfeed X */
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

/* social API: delete_notification */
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

/* settings: message privacy + chat heads */
const Q = (str) => JSON.stringify(str);
{
  const f = path.join(R, "src/app/Settings/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  if (!s.includes("message_privacy")) {
    s = s.replace(
      Q('        privacy_wall_view: p.privacyWallView || "everyone",\n      });'),
      Q('        privacy_wall_view: p.privacyWallView || "everyone",\n        message_privacy: p.messagePrivacy || "everyone",\n      });'),
    );
    const rows = Q(
      '                  ["privacy_wall_view", "Wall visibility", "Who can read what\'s on your wall."],\n                ].map(([key, label, hint]) => (',
    );
    if (s.includes(rows)) {
      const rep = Q(
        '                  ["privacy_wall_view", "Wall visibility", "Who can read what\'s on your wall."],\n                  ["message_privacy", "Who can message me", "Members outside your friends list can only chat if this is Everyone."],\n                ].map(([key, label, hint]) => (',
      );
      s = s.replace(rows, rep);
    }
  }
  const nb = Q(
    '              <Button className="mt-4" loading={busy} onClick={() => save({ ...notif, notification_sound: sound })}>\n                Save notification settings\n              </Button>',
  );
  if (s.includes(nb) && !s.includes("Floating chat heads")) {
    const card = Q(
      '              <div className="card mt-4 p-4">\n                <SectionLabel>Chat display</SectionLabel>\n                <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">Floating chat heads show unread conversations as small avatar bubbles you can open or dismiss anywhere in the app.</p>\n                <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3 dark:border-slate-800">\n                  <span className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">Floating chat heads</span>\n                  <input type="checkbox" defaultChecked={typeof window !== "undefined" && localStorage.getItem("ft_chat_heads") !== "off"} onChange={(e) => { localStorage.setItem("ft_chat_heads", e.target.checked ? "on" : "off"); window.dispatchEvent(new Event("ft-chat-heads-change")); }} className="h-5 w-5 cursor-pointer accent-sky-500" />\n                </label>\n              </div>\n',
    );
    s = s.replace(nb, card + nb);
  }
  fs.writeFileSync(f, s);
  log.push("settings");
}
/* messages: labels, receipts, emoji groups, stickers, presence, buzz */
{
  const f = path.join(R, "src/app/Messages/page.tsx");
  let s = fs.readFileSync(f, "utf8");
  const l3 = [];
  /* wire search + people-you-may-know + responsive presence bar */
  if (!s.includes("MemberSearchPanel")) {
    s = s.replace(
      `import { AppShell, PageHeader } from "@/components/AppShell";`,
      `import { AppShell, PageHeader } from "@/components/AppShell";
import MemberSearchPanel from "@/components/MemberSearchPanel";
import PresenceBar from "@/components/PresenceBar";`
    );
    l3.push("msg imports");
  }
  if (!s.includes("<MemberSearchPanel")) {
    /* insert the search panel directly above the existing chat-search box */
    const anchor = `            <div className="border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />`;
    if (s.includes(anchor)) {
      s = s.replace(
        anchor,
        `            <MemberSearchPanel onStarted={(id) => setActive(id)} />
` + anchor
      );
      l3.push("search panel");
    } else {
      /* fallback: put it right after the list header buttons */
      s = s.replace(
        `<AppShell active="messages">`,
        `<AppShell active="messages">`
      );
      l3.push("search panel anchor shifted");
    }
  }
  if (!s.includes("<PresenceBar")) {
    const a = `<AppShell active="messages">`;
    if (s.includes(a)) {
      s = s.replace(a, `<AppShell active="messages">
        <PresenceBar />`);
      l3.push("presence bar");
    }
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
      l3.push("grouped picker");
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
    s = s.replace('                      const mine = me && m.senderId === me.id;', '                      const mine = me && m.senderId === me.id;\n                      const isBuzz = m.mediaType === "buzz";');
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
  if (false && !s.includes("function PresenceBar")) {
    s = s.replace('<AppShell active="messages">', '<AppShell active="messages">\n        <PresenceBar />');
    s += [
      '',
      'const PRESENCE_OPTIONS = [',
      '  { key: "available", label: "Available", dot: "bg-emerald-500" },',
      '  { key: "busy", label: "Busy", dot: "bg-rose-500" },',
      '  { key: "away", label: "Away", dot: "bg-amber-500" },',
      '  { key: "invisible", label: "Invisible", dot: "bg-slate-400" },',
      '];',
      '',
      'function PresenceBar() {',
      '  const [status, setStatus] = useState("available");',
      '  useEffect(() => {',
      '    fetch("/api/chat?action=presence_get")',
      '      .then((r) => r.json())',
      '      .then((d) => d?.status && setStatus(d.status))',
      '      .catch(() => undefined);',
      '  }, []);',
      '  const set = async (next: string) => {',
      '    setStatus(next);',
      '    try {',
      '      await api("/api/chat", { method: "POST", body: JSON.stringify({ action: "presence_set", status: next }) });',
      '      notify.success("Status updated to " + next);',
      '    } catch (err) {',
      '      notify.error((err as Error).message);',
      '    }',
      '  };',
      '  return (',
      '    <div className="card mb-4 flex flex-wrap items-center gap-2 p-3">',
      '      <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">My status</span>',
      '      {PRESENCE_OPTIONS.map((o) => (',
      '        <button',
      '          key={o.key}',
      '          type="button"',
      '          onClick={() => set(o.key)}',
      '          aria-pressed={status === o.key}',
      '          className={cx(',
      '            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition active:scale-95 cursor-pointer",',
      '            status === o.key ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/10" : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",',
      '          )}',
      '        >',
      '          <span className={"h-2 w-2 rounded-full " + o.dot} />',
      '          {o.label}',
      '        </button>',
      '      ))}',
      '    </div>',
      '  );',
      '}',
      '',
    ].join("\n");
    l3.push("presence bar");
  }
  fs.writeFileSync(f, s);
  log.push("messages(" + l3.join(",") + ")");
}

/* notifications: header actions + row delete + hidden wrapper */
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
    }
    const rowA = '                    {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" />}\n                  </Link>';
    if (s.includes(rowA)) {
      s = s.replace(rowA, '                    {!n.isRead && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" />}\n                    </Link>\n                  <button type="button" onClick={async () => {\n                    if (busyId) return;\n                    setBusyId(n.id);\n                    try {\n                      await api("/api/social?action=delete_notification", { method: "POST", body: JSON.stringify({ id: n.id }) });\n                      notify.success("Notification deleted");\n                      await qc.invalidateQueries({ queryKey: ["notifications"] });\n                    } catch (err) { notify.error((err as Error).message); } finally { setBusyId(null); }\n                  }} disabled={busyId === n.id} aria-label="Delete this notification" title="Delete" className="mt-0.5 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-transparent text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-500 active:scale-90 disabled:opacity-40 dark:hover:bg-rose-500/10">\n                    {busyId === n.id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-rose-500" /> : <Trash2 className="h-4 w-4" />}\n                  </button>\n                  </div>');
      /* make the row a div + inner Link */
      s = s.replace('                return (\n                  <Link\n                    key={n.id}\n                    href={n.actionUrl || "/NewsFeed"}\n', '                return (\n                  <div\n                    key={n.id}\n');
      s = s.replace('                    <div className="relative">\n                      <Avatar name={n.fromUserName}', '                    <Link href={n.actionUrl || "/NewsFeed"} className="flex min-w-0 flex-1 items-start gap-3">\n                    <div className="relative">\n                      <Avatar name={n.fromUserName}');
      log.push("notifs rows");
    }
    const listA = '        <div className="mt-4">\n          {list.isLoading ? (';
    if (s.includes(listA)) {
      s = s.replace(listA, '        {hidden ? (\n          <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-4">\n            <p className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">Notifications hidden — your alerts are safe and still counted.</p>\n            <Button size="sm" onClick={() => setHidden(false)}><Eye className="h-4 w-4" /> Show notifications</Button>\n          </div>\n        ) : (\n        <div className="mt-4">\n          {list.isLoading ? (');
      const prefA = '        <div className="card mt-6 p-5">\n          <SectionLabel>Notification preferences</SectionLabel>';
      if (s.includes(prefA)) s = s.replace(prefA, '        )}\n\n        <div className="card mt-6 p-5">\n          <SectionLabel>Notification preferences</SectionLabel>');
      log.push("notifs wrapper");
    }
    fs.writeFileSync(f, s);
  } else log.push("notifs ok");
}

/* admin: Flowy studio */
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
        s += FS_STUDIO;
        if (!/useCallback/.test(s.split("\n")[2] || "")) s = s.replace('import { useEffect, useRef, useState } from "react";', 'import { useEffect, useCallback, useRef, useState } from "react";');
        if (!/\bMic,/.test(s)) s = s.replace("  Megaphone, Settings as SettingsIcon, LogOut, Lock, MapPin, Activity, RefreshCw, Trash2,", "  Megaphone, Settings as SettingsIcon, LogOut, Lock, MapPin, Activity, RefreshCw, Trash2, Mic, Square,");
        log.push("admin flowy studio");
      } else log.push("admin render anchor shifted");
    } else log.push("admin sections anchor shifted");
  } else log.push("admin flowy ok");
  fs.writeFileSync(f, s);
}

/* flowy voice route: ElevenLabs clone */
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
      '      // fall through to Cloudflare / device voice',
      '    }',
      '  }',
      '',
    ].join("\n");
    s = s.replace(tokLine, tokLine + "\n" + add);
    fs.writeFileSync(f, s);
    log.push("elevenlabs");
  } else log.push("elevenlabs ok");
}

/* flowy widget: play recorded clips first */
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
      '    // 1) Admin-recorded REAL human voice (voice cloning) — highest priority',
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
      '    // 2) Premium AI voice if the server has a TTS key configured',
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
      '    // 3) Natural device voice fallback',
      '    speakWithDevice(text);',
      '  };',
    ].join("\n");
    s = s.replace(m[0], rep);
    fs.writeFileSync(f, s);
    log.push("flowy voice clips");
  } else log.push("flowy clips ok");
}

/* CSS */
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
      '/* Buzz animation */',
      '@keyframes ftshake { 0%,100% { transform: translateX(0) } 15% { transform: translateX(-6px) } 30% { transform: translateX(6px) } 45% { transform: translateX(-4px) } 60% { transform: translateX(4px) } 75% { transform: translateX(-2px) } }',
      '.ft-buzz { animation: ftshake .6s ease; }',
      '',
      '/* Cart compact layout */',
      '.ftv2-cart .card { padding: .75rem; }',
      '.ftv2-cart .duotone { border-radius: .75rem; }',
      '.ftv2-cart .sticky.bottom-0 { border-radius: 1.25rem 1.25rem 0 0; box-shadow: 0 -14px 34px -20px rgba(15,23,42,.45); padding-bottom: calc(env(safe-area-inset-bottom) + .75rem); }',
      '@media (min-width:1024px) { .ftv2-cart .card { padding: 1.1rem; } .ftv2-cart .sticky.bottom-0 { border-radius: 1.25rem; } }',
      '',
      '/* Deep navy accents */',
      '[data-theme-key="deep_navy"] header { border-bottom: 2px solid #13294b; }',
      '',
    ].join("\n");
    fs.writeFileSync(f, s);
    log.push("css");
  } else log.push("css ok");
}

console.log("ALL PATCHED:", log.join(" | "));
