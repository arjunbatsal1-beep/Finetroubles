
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
        "/api/bot?action=dashboard&" + q(creds),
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
      const dash = await api<{ personas: { vanessa: Record<string, unknown> }; config: Record<string, unknown> }>(
        "/api/bot?action=dashboard&" + q(creds),
      );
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
          const { file } = await compressBeforeUpload(new File([blob], "flowy-" + Date.now() + ".webm", { type: "audio/webm" }));
          const fd = new FormData();
          fd.append("file", file);
          const up = await fetch("/api/upload", { method: "POST", body: fd }).then((r) => r.json());
          if (!up.url) throw new Error(up.error || "Upload failed");
          const next: VoiceClip = { id: "clip-" + Date.now(), label: clipLabel || "Clip", url: up.url, keywords: (clipLabel || "clip").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean) };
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
      timerRef.current = setInterval(() => setRecSecs((n) => n + 1), 1000);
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
          <input
            type="checkbox"
            checked={voiceEnabled}
            onChange={async (e) => {
              setVoiceEnabled(e.target.checked);
              await api("/api/bot", { method: "POST", body: JSON.stringify({ ...creds, action: "flowy_voice_save", clips, enabled: e.target.checked }) }).catch(() => {});
            }}
            className="h-5 w-5 cursor-pointer accent-sky-500"
          />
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
