"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Banknote,
  Check,
  ChevronRight,
  CreditCard,
  Landmark,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  FLOWY_PROFILE,
  VANESSA_LEGACY,
  flowyMergedGreeting,
  runFlowy,
  type FlowyCard,
  type FlowyReply,
} from "@/lib/flowy/flowyBrain";

type Msg = { id: number; role: "flowy" | "user"; text: string; reply?: FlowyReply };

const SR_LANG: Record<string, string> = {
  en: "en-US", fr: "fr-FR", es: "es-ES", ar: "ar-SA", hi: "hi-IN", yo: "en-NG",
};

type BotPersona = { name?: string; avatarUrl?: string; voiceId?: string; speed?: number; pitch?: number };
type BotStatus = {
  config?: { welcomeGreeting?: string; voiceEnabled?: boolean };
  personas?: { vanessa?: BotPersona };
};

/** Prefer the most natural, human-sounding voice available on the device. */
function scoreVoice(name: string, lang: string, wanted: string): number {
  const n = (name || "").toLowerCase();
  let s = 0;
  if (n.includes("natural") && n.includes("online")) s += 120;
  else if (n.includes("natural")) s += 100;
  if (n.includes("neural")) s += 90;
  if (n.includes("google")) s += 85;
  if (n.includes("aria")) s += 80;
  if (n.includes("jenny")) s += 78;
  if (n.includes("samantha")) s += 76;
  if (n.includes("libby") || n.includes("ava") || n.includes("emma")) s += 70;
  if (n.includes("premium")) s += 60;
  if (n.includes("compact")) s -= 40;
  if (n.includes("espeak")) s -= 80;
  if (wanted && n.includes(wanted.toLowerCase())) s += 150;
  if (lang) s += 20;
  return s;
}

function CardView({ card, confirmed, onConfirm }: { card: FlowyCard; confirmed: boolean; onConfirm: () => void }) {
  if (card.kind === "payment_methods") {
    return (
      <div className="mt-2 space-y-1.5 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left">
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-sky-300">
          <CreditCard className="h-3.5 w-3.5" /> Live marketplace payment methods
        </p>
        {card.methods.map((m) => {
          const Icon = m.type === "crypto" ? Banknote : m.type === "card_payment_link" ? CreditCard : Landmark;
          return (
            <div key={m.label} className="flex items-start gap-2 rounded-xl bg-white/[0.05] px-2.5 py-2">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-white">{m.label}</p>
                <p className="text-[11px] font-medium leading-snug text-white/60">{m.detail}</p>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  if (card.kind === "cart_summary") {
    return (
      <div className="mt-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-500/20 text-sky-300"><ShoppingBag className="h-5 w-5" /></span>
        <div>
          <p className="text-[13.5px] font-extrabold text-white">{card.count} item{card.count === 1 ? "" : "s"} in cart</p>
          <p className="text-[12px] font-bold text-emerald-300 tabular-nums">≈ ${card.totalUsd}.00 total</p>
        </div>
      </div>
    );
  }
  if (card.kind === "order_status") {
    return (
      <div className="mt-2 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3 text-left">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-500/20 text-emerald-300"><ShieldCheck className="h-5 w-5" /></span>
        <div>
          <p className="text-[13.5px] font-extrabold text-white">Order {card.orderId}</p>
          <p className="text-[12px] font-semibold text-white/65">{card.status} · ${card.totalUsd}</p>
        </div>
      </div>
    );
  }
  const isRent = card.kind === "rent_space";
  return (
    <div className="mt-2 rounded-2xl border border-sky-400/25 bg-gradient-to-br from-sky-500/15 to-indigo-500/10 p-3.5 text-left">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-sky-300">
        {isRent ? <Store className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
        {isRent ? "Space application · needs your OK" : "Prepare change · needs your OK"}
      </p>
      {isRent ? (
        <div className="mt-2 flex items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-bold text-white">Verified Marketplace Space</p>
            <p className="text-[11.5px] font-semibold text-white/60">{card.months} month{card.months > 1 ? "s" : ""} · ${card.monthlyUsd}/mo</p>
          </div>
          <p className="text-2xl font-black text-emerald-300 tabular-nums">${card.totalUsd}.00</p>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xl font-black tracking-wider text-white">{card.code}</p>
            <p className="text-[11.5px] font-semibold text-white/60">{card.scope} · ends {card.ends}</p>
          </div>
          <span className="rounded-2xl bg-emerald-500 px-3 py-1.5 text-sm font-black text-white">{card.percent}% OFF</span>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        {confirmed ? (
          <span className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-500 text-[13px] font-extrabold text-white">
            <Check className="h-4 w-4" /> Confirmed — Done
          </span>
        ) : (
          <button type="button" onClick={onConfirm} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#2563EB] text-[13px] font-extrabold text-white transition hover:bg-[#1D4ED8] active:scale-[0.99]">
            <Check className="h-4 w-4" /> {isRent ? "Prepare application" : `Confirm ${card.code}`}
          </button>
        )}
      </div>
    </div>
  );
}

export function FlowyWidget() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [listening, setListening] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [lang, setLang] = useState("en");
  const [confirmedKey, setConfirmedKey] = useState<string | null>(null);
  const [micError, setMicError] = useState("");
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceClips, setVoiceClips] = useState<{ id: string; label: string; url: string; keywords: string[] }[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Admin-controlled identity & greeting (from Admin Panel → Bot & Voice Persona Studio)
  const [botName, setBotName] = useState(FLOWY_PROFILE.name);
  const [botAvatar, setBotAvatar] = useState("");
  const [botVoiceId, setBotVoiceId] = useState("");
  const [botSpeed, setBotSpeed] = useState(1);
  const [botPitch, setBotPitch] = useState(1.1);
  const [welcomeGreeting, setWelcomeGreeting] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [serverVoiceReady, setServerVoiceReady] = useState(false);

  const idRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recogRef = useRef<{ stop?: () => void } | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const speakerRef = useRef(speakerOn);
  speakerRef.current = speakerOn;

  useEffect(() => {
    setMounted(true);
    // Admin check (self-contained; safe if the endpoint is unavailable)
    fetch("/api/auth?action=me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { isAdminOwner?: boolean; user?: { firstName?: string } | null }) => {
        setIsAdmin(Boolean(d?.isAdminOwner));
      })
      .catch(() => setIsAdmin(false));
    // Admin-managed persona + greeting
    fetch("/api/bot?action=status", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: BotStatus) => {
        const p = d?.personas?.vanessa;
        if (p?.name) setBotName(p.name);
        if (p?.avatarUrl) setBotAvatar(p.avatarUrl);
        if (p?.voiceId) setBotVoiceId(p.voiceId);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        setBotSpeed(Number(p?.speed) || 1);
        setBotPitch(Number(p?.pitch) || 1.1);
        if (d?.config?.welcomeGreeting) setWelcomeGreeting(d.config.welcomeGreeting);
      })
      .catch(() => undefined);
    // Admin-recorded real human voice clips (voice cloning)
    fetch("/api/bot?action=flowy_voice_get", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => { setVoiceClips(d?.clips || []); setVoiceEnabled(d?.enabled !== false); })
      .catch(() => undefined);
    // Premium AI voice is optional: activates only if the server has a TTS key
    fetch("/api/flowy/voice", { method: "OPTIONS" })
      .then((r) => setServerVoiceReady(r.ok))
      .catch(() => setServerVoiceReady(false));
    return () => {
      timersRef.current.forEach(clearTimeout);
      try { recogRef.current?.stop?.(); } catch { /* noop */ }
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, steps, busy]);

  const speak = (text: string) => {
    if (!speakerRef.current) return;
    if (voiceEnabled && voiceClips.length > 0) {
      const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
      const scored = voiceClips
        .map((c) => ({ clip: c, hits: c.keywords.filter((k) => words.includes(k.toLowerCase())).length }))
        .sort((a, b) => b.hits - a.hits);
      if (scored[0] && scored[0].hits > 0) {
        void new Audio(scored[0].clip.url).play().catch(() => undefined);
        setVoiceNote("Real recorded voice · " + scored[0].clip.label);
        return;
      }
    }
    if (serverVoiceReady) {
      fetch("/api/flowy/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang }),
      })
        .then(async (r) => {
          if (!r.ok) throw new Error("no tts");
          const j = (await r.json()) as { audio?: string; mime?: string };
          if (!j.audio) throw new Error("no audio");
          const src = j.audio.startsWith("data:") ? j.audio : `data:${j.mime || "audio/mpeg"};base64,${j.audio}`;
          void new Audio(src).play();
          setVoiceNote("Premium AI voice");
        })
        .catch(() => speakWithDevice(text));
      return;
    }
    speakWithDevice(text);
  };

  const speakWithDevice = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[•·]/g, ", "));
      u.rate = botSpeed || 1;
      u.pitch = botPitch || 1.1;
      u.lang = SR_LANG[lang] || "en-US";
      const voices = window.speechSynthesis.getVoices?.() || [];
      const wanted = (botVoiceId || "").toLowerCase();
      const match = voices.find((v) => v.name.toLowerCase() === wanted)
        || voices.find((v) => v.name.toLowerCase().includes(wanted) && wanted.length > 3)
        || voices.find((v) => v.lang?.toLowerCase().startsWith((SR_LANG[lang] || "en").slice(0, 2)));
      if (match) u.voice = match;
      window.speechSynthesis.speak(u);
    } catch {
      /* speech optional */
    }
  };

  const presentReply = (reply: FlowyReply, echoUser?: string) => {
    if (echoUser) {
      idRef.current += 1;
      setMessages((m) => [...m, { id: idRef.current, role: "user", text: echoUser }]);
    }
    setBusy(true);
    setSteps([]);
    reply.steps.forEach((s, i) => {
      const t = setTimeout(() => setSteps((prev) => [...prev, s]), 340 * (i + 1));
      timersRef.current.push(t);
    });
    const done = setTimeout(() => {
      idRef.current += 1;
      setMessages((m) => [...m, { id: idRef.current, role: "flowy", text: reply.say, reply }]);
      setSteps([]);
      setBusy(false);
      speak(reply.say);
    }, 340 * reply.steps.length + 240);
    timersRef.current.push(done);
  };

  const openPanel = () => {
    setOpen(true);
    if (messages.length === 0) {
      const custom = welcomeGreeting.trim();
      const base = flowyMergedGreeting();
      const reply: FlowyReply = custom
        ? { ...base, say: custom }
        : base;
      presentReply(reply);
    }
  };

  const send = (preset?: string) => {
    const value = (preset ?? draft).trim();
    if (!value || busy) return;
    setDraft("");
    setMicError("");
    presentReply(runFlowy(value), value);
  };

  const toggleMic = () => {
    if (listening) { try { recogRef.current?.stop?.(); } catch { /* noop */ } setListening(false); return; }
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) { setMicError("Voice input isn’t supported here — type below or tap a suggestion."); return; }
    const rec = new SR();
    recogRef.current = rec;
    rec.lang = SR_LANG[lang] || "en-US";
    rec.interimResults = false;
    rec.onresult = (e: { results: { 0: { 0: { transcript: string } } } }) => { const t = e.results[0][0].transcript; if (t) send(t); };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    try { rec.start(); setListening(true); setMicError(""); } catch { setMicError("Couldn’t start the mic — you can type instead."); }
  };

  const endCall = () => {
    try { recogRef.current?.stop?.(); } catch { /* noop */ }
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setListening(false);
    setOpen(false);
  };

  const onConfirmCard = (card: FlowyCard) => {
    const key = `${card.kind}-${JSON.stringify(card)}`;
    setConfirmedKey(key);
    const doneText =
      card.kind === "discount"
        ? `Done — ${card.code} is prepared as a ${card.percent}% discount (${card.scope}, ends ${card.ends}). On the live app this creates the promo after your final approval.`
        : card.kind === "rent_space"
          ? `Your ${card.months}-month Space application (≈ $${card.totalUsd}.00) is prepared. On the live app it opens the verified rental form, then posts to /api/spaces?action=apply and alerts your Admin’s Marketplace Spaces queue.`
          : "Confirmed — all set.";
    idRef.current += 1;
    setMessages((m) => [...m, { id: idRef.current, role: "flowy", text: doneText }]);
    speak(doneText);
  };

  const face = (size: string, text: string) =>
    botAvatar ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={botAvatar} alt={botName} className={`${size} shrink-0 rounded-full object-cover ring-2 ring-white/40`} />
    ) : (
      <span className={`${size} grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#7C3AED] via-[#2563EB] to-[#06B6D4] ${text}`}>
        <Sparkles className="h-1/2 w-1/2 text-white" />
      </span>
    );

  return (
    <>
      {/* Compact translucent launcher — Vanessa's exact spot (bottom-[82px] right-4 / lg:bottom-6) */}
      {mounted && !open ? (
        <button
          type="button"
          onClick={openPanel}
          aria-label={`Open ${botName} — voice concierge`}
          title={`${botName} · voice concierge`}
          className="fixed bottom-[82px] right-4 z-[75] grid h-11 w-11 place-items-center rounded-full border border-white/50 bg-white/45 shadow-[0_10px_26px_-12px_rgba(15,23,42,0.5)] backdrop-blur-md transition hover:scale-105 hover:bg-white/70 active:scale-95 lg:bottom-6"
        >
          <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full">
            {face("h-9 w-9", "")}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white/70 bg-emerald-400" />
          </span>
        </button>
      ) : null}

      {mounted && open
        ? createPortal(
            <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={`${botName} voice concierge`}>
              <div className="absolute inset-0 bg-slate-950/45" onClick={endCall} />
              <aside className="fixed bottom-[140px] right-3 z-[100] flex h-[min(72dvh,620px)] w-[calc(100vw-24px)] max-w-[380px] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#0A1120] text-white shadow-2xl lg:bottom-[5.5rem] lg:right-6">
                {/* Header */}
                <header className="relative shrink-0 overflow-hidden border-b border-white/10 bg-gradient-to-r from-[#1E1B4B]/95 via-[#0F1B33]/95 to-[#0B1220]/95 px-4 pb-3 pt-[max(0.8rem,env(safe-area-inset-top))]">
                  <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#7C3AED]/25 blur-3xl" />
                  <div className="relative flex items-center gap-3">
                    <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl">
                      {face("h-12 w-12", "text-2xl")}
                      {(busy || listening) && <span className="absolute inset-0 animate-ping rounded-2xl bg-sky-400/25 [animation-duration:1.6s]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-[15.5px] font-black tracking-tight">
                        <span className="truncate">{botName}</span>
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">Voice AI</span>
                      </p>
                      <p className="truncate text-[11px] font-semibold text-white/60">Flowy × Vanessa · Marketplace concierge</p>
                    </div>
                    {isAdmin ? (
                      <a
                        href="/AdminPanel"
                        title="Admin: change name, avatar & welcome message"
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/18 active:scale-95"
                      >
                        <ShieldCheck className="h-4.5 w-4.5" />
                      </a>
                    ) : null}
                    <button type="button" onClick={endCall} aria-label="End call" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-500 text-white shadow-lg transition hover:bg-rose-600 active:scale-95">
                      <PhoneOff className="h-4.5 w-4.5" />
                    </button>
                  </div>

                  <p className="relative mt-2 flex items-center gap-1.5 text-[10.5px] font-semibold text-white/55">
                    <Lock className="h-3 w-3 shrink-0" />
                    Name, avatar &amp; welcome message are managed by the Admin
                    {isAdmin ? " — open Admin Panel → Bot & Voice" : ""}
                  </p>

                  {/* language chips */}
                  <div className="no-scrollbar relative mt-2.5 flex gap-1.5 overflow-x-auto">
                    {FLOWY_PROFILE.languages.map((l) => (
                      <button key={l.code} type="button" onClick={() => setLang(l.code)} aria-pressed={lang === l.code} className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition active:scale-95 ${lang === l.code ? "bg-white text-slate-900" : "bg-white/10 text-white/70 hover:bg-white/18"}`}>
                        {l.label}
                      </button>
                    ))}
                  </div>
                </header>

                {/* Transcript */}
                <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" style={{ WebkitOverflowScrolling: "touch" }}>
                  {messages.map((m) =>
                    m.role === "user" ? (
                      <div key={m.id} className="flex justify-end">
                        <p className="max-w-[82%] rounded-2xl rounded-br-md bg-[#2563EB] px-3.5 py-2.5 text-[13.5px] font-semibold leading-snug text-white shadow">{m.text}</p>
                      </div>
                    ) : (
                      <div key={m.id} className="flex items-start gap-2.5">
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full">{face("h-8 w-8", "")}</span>
                        <div className="min-w-0 max-w-[85%]">
                          <div className="rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.07] px-3.5 py-2.5">
                            <p className="text-[13.5px] font-semibold leading-relaxed text-white/92">{m.text}</p>
                            {m.reply?.card ? (
                              <CardView card={m.reply.card} confirmed={confirmedKey === `${m.reply.card.kind}-${JSON.stringify(m.reply.card)}`} onConfirm={() => onConfirmCard(m.reply!.card!)} />
                            ) : null}
                          </div>
                          {m.reply?.suggestions?.length ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {m.reply.suggestions.map((s) => (
                                <button key={s} type="button" onClick={() => send(s)} disabled={busy} className="inline-flex items-center gap-1 rounded-full border border-sky-300/25 bg-sky-400/10 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-400/20 active:scale-95 disabled:opacity-50">
                                  {s}
                                  <ChevronRight className="h-3 w-3" />
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )
                  )}

                  {busy ? (
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#06B6D4]">
                        <Sparkles className="h-4 w-4 animate-pulse text-white" />
                      </span>
                      <div className="w-[88%] rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.05] px-3.5 py-3">
                        <ul className="space-y-1.5">
                          {steps.map((s, i) => (
                            <li key={`${s}-${i}`} className="flex items-start gap-2 text-[11.5px] font-semibold leading-snug text-white/75">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              <span>{s}</span>
                            </li>
                          ))}
                          <li className="flex items-center gap-2 pt-0.5 text-[11.5px] font-bold text-sky-300">
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-sky-300/30 border-t-sky-300" />
                            Flowy is working…
                          </li>
                        </ul>
                      </div>
                    </div>
                  ) : null}
                  {micError ? <p className="px-1 text-[11px] font-semibold text-amber-300">{micError}</p> : null}
                  {voiceNote ? <p className="px-1 text-[10px] font-semibold text-emerald-300">Voice: {voiceNote}</p> : null}
                </div>

                {/* Footer controls + typed input */}
                <footer className="shrink-0 border-t border-white/10 bg-white/[0.04] px-3 pb-[max(0.8rem,env(safe-area-inset-bottom))] pt-2.5">
                  <div className="mb-2.5 flex items-center justify-center gap-2">
                    <button type="button" onClick={toggleMic} aria-pressed={listening} className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-[12.5px] font-extrabold transition active:scale-95 ${listening ? "bg-rose-500 text-white" : "bg-white/10 text-white hover:bg-white/18"}`}>
                      {listening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
                      {listening ? "Listening…" : "Talk"}
                    </button>
                    <button type="button" onClick={() => setSpeakerOn((v) => !v)} aria-label={speakerOn ? "Mute voice" : "Unmute voice"} className={`grid h-11 w-11 place-items-center rounded-full transition active:scale-95 ${speakerOn ? "bg-white/10 text-sky-300 hover:bg-white/18" : "bg-white/5 text-white/45"}`}>
                      {speakerOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                    </button>
                    <button type="button" onClick={endCall} aria-label="End call" className="grid h-11 w-11 place-items-center rounded-full bg-rose-500 text-white transition hover:bg-rose-600 active:scale-95">
                      <PhoneOff className="h-4.5 w-4.5" />
                    </button>
                  </div>
                  <div className="flex h-12 items-center gap-2 rounded-full border border-white/10 bg-white/10 pl-4 pr-1.5 focus-within:border-sky-400/50">
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && send()}
                      placeholder="Type to Flowy…  (try: rent a Space for 3 months)"
                      className="min-w-0 flex-1 bg-transparent text-[13.5px] font-semibold text-white outline-none placeholder:font-medium placeholder:text-white/45"
                    />
                    <button type="button" onClick={() => send()} disabled={!draft.trim() || busy} aria-label="Send" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2563EB] text-white transition hover:bg-[#1D4ED8] active:scale-95 disabled:opacity-40">
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </footer>
              </aside>
            </div>,
            document.body
          )
        : null}
    </>
  );
}

export default FlowyWidget;
