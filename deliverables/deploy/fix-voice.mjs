import fs from "node:fs";

const R = "/tmp/orig";
const log = [];

/* ---- 1) Admin Panel: Upload-only voice + speed/pitch controls ---- */
{
  const f = R + "/src/app/AdminPanel/page.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  /* remove the Record button entirely, keep Upload only */
  const recLine = '              <Button className="flex-1" onClick={startRec}><Mic className="h-4 w-4" /> Record clip</Button>';
  if (s.includes(recLine)) {
    s = s.replace(recLine, "");
    log.push("record button removed");
  }
  const stopLine = '              <Button variant="danger" className="flex-1" onClick={stopRec}><Square className="h-4 w-4" /> Stop ({recSecs}s)</Button>';
  if (s.includes(stopLine)) {
    s = s.replace(stopLine, "");
    log.push("stop button removed");
  }

  /* add speed + pitch sliders under the voice select */
  if (!s.includes("Voice speed")) {
    const selEnd = s.indexOf('            </Field>\n            <Field label="Welcome message');
    if (selEnd > 0) {
      const insert = [
        '            <Field label="Voice speed">',
        '              <input',
        '                type="range"',
        "                min={0.6}",
        "                max={1.6}",
        "                step={0.05}",
        "                value={voiceSpeed}",
        "                onChange={(e) => setVoiceSpeed(Number(e.target.value))}",
        '                className="w-full cursor-pointer accent-sky-500"',
        "              />",
        '              <p className="mt-0.5 text-[11px] font-bold text-slate-400">{voiceSpeed.toFixed(2)}× — 1.00 is normal, lower is slower</p>',
        "            </Field>",
        '            <Field label="Voice pitch (tone)">',
        "              <input",
        '                type="range"',
        "                min={0.5}",
        "                max={1.8}",
        "                step={0.05}",
        "                value={voicePitch}",
        "                onChange={(e) => setVoicePitch(Number(e.target.value))}",
        '                className="w-full cursor-pointer accent-sky-500"',
        "              />",
        '              <p className="mt-0.5 text-[11px] font-bold text-slate-400">{voicePitch.toFixed(2)} — higher sounds brighter, lower sounds deeper</p>',
        "            </Field>",
        "",
      ].join("\n");
      s = s.slice(0, selEnd) + insert + s.slice(selEnd);
      l.push("speed/pitch sliders");
    } else l.push("slider anchor shifted");
  }

  /* state */
  if (!s.includes("const [voiceSpeed")) {
    s = s.replace(
      '  const [voiceId, setVoiceId] = useState("Microsoft Aria");',
      '  const [voiceId, setVoiceId] = useState("Microsoft Aria");\n  const [voiceSpeed, setVoiceSpeed] = useState(1);\n  const [voicePitch, setVoicePitch] = useState(1.1);',
    );
    l.push("voice state");
  }

  /* save them into the persona */
  s = s.replace(
    'vanessa: { ...dash.personas.vanessa, name, avatarUrl, voiceId }',
    'vanessa: { ...dash.personas.vanessa, name, avatarUrl, voiceId, speed: voiceSpeed, pitch: voicePitch }',
  );
  log.push("persona save incl speed/pitch");

  /* load speed/pitch */
  s = s.replace(
    '        setVoiceId(d.personas?.vanessa?.voiceId || "Microsoft Aria");',
    '        setVoiceId(d.personas?.vanessa?.voiceId || "Microsoft Aria");\n        setVoiceSpeed(Number(d.personas?.vanessa?.speed) || 1);\n        setVoicePitch(Number(d.personas?.vanessa?.pitch) || 1.1);',
  );
  log.push("voice load speed/pitch");

  fs.writeFileSync(f, s);
  log.push("adminVoice(" + l.join(",") + ")");
}

/* ---- 2) Bot API: accept speed/pitch (persona_save already merges) ---- */
/* (persona_save merges whole persona objects, so speed/pitch persist automatically) */

/* ---- 3) FlowyWidget: honour admin voiceId + speed/pitch on device voice ---- */
{
  const f = R + "/src/components/flowy/FlowyWidget.tsx";
  let s = fs.readFileSync(f, "utf8");
  const l = [];

  if (!s.includes("botSpeed")) {
    s = s.replace(
      '  const [botVoiceId, setBotVoiceId] = useState("");',
      '  const [botVoiceId, setBotVoiceId] = useState("");\n  const [botSpeed, setBotSpeed] = useState(1);\n  const [botPitch, setBotPitch] = useState(1.1);',
    );
    l.push("widget voice state");
  }
  s = s.replace(
    '        if (p?.voiceId) setBotVoiceId(p.voiceId);',
    '        if (p?.voiceId) setBotVoiceId(p.voiceId);\n        setBotSpeed(Number(p?.speed) || 1);\n        setBotPitch(Number(p?.pitch) || 1.1);',
  );
  /* device voice uses the admin speed/pitch + exact requested voice */
  s = s.replace(
    /  const speakWithDevice = \(text: string\) => \{[\s\S]*?\n  \};/,
    [
      "  const speakWithDevice = (text: string) => {",
      "    if (typeof window === \"undefined\" || !(\"speechSynthesis\" in window)) return;",
      "    try {",
      "      window.speechSynthesis.cancel();",
      "      const u = new SpeechSynthesisUtterance(text.replace(/[•·]/g, \", \"));",
      "      u.rate = botSpeed || 1;",
      "      u.pitch = botPitch || 1.1;",
      "      u.lang = SR_LANG[lang] || \"en-US\";",
      "      const voices = window.speechSynthesis.getVoices?.() || [];",
      "      const wanted = (botVoiceId || \"\").toLowerCase();",
      "      const match = voices.find((v) => v.name.toLowerCase() === wanted)",
      "        || voices.find((v) => v.name.toLowerCase().includes(wanted) && wanted.length > 3)",
      "        || voices.find((v) => v.lang?.toLowerCase().startsWith((SR_LANG[lang] || \"en\").slice(0, 2)));",
      "      if (match) u.voice = match;",
      "      window.speechSynthesis.speak(u);",
      "    } catch {",
      "      /* speech optional */",
      "    }",
      "  };",
    ].join("\n"),
  );
  l.push("device voice honours admin settings");

  fs.writeFileSync(f, s);
  log.push("widget(" + l.join(",") + ")");
}

/* ---- 4) keep staging copies in sync ---- */
fs.writeFileSync("/app/deliverables/deploy/FlowyWidget.tsx", fs.readFileSync(R + "/src/components/flowy/FlowyWidget.tsx", "utf8"));

console.log("VOICE FIX:", log.join(" | "));
