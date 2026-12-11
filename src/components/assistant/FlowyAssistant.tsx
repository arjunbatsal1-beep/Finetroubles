"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Mic,
  MicOff,
  Pencil,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";

/**
 * Flowy — the voice assistant that now sits where Vanessa used to be.
 *
 * It keeps everything Vanessa did (support, safety, gift cards, shop help,
 * moderation answers) and adds Flowy's abilities:
 *   - greets you by name, out loud
 *   - talk back with your voice (speech recognition) or type
 *   - thinks out loud in visible steps
 *   - action cards that wait for your OK
 *   - suggests the next step
 *   - speaks several languages
 *
 * The name and avatar are editable and remembered in localStorage, so you can
 * call the assistant anything you like.
 */

type Step = { id: number; label: string; state: "active" | "done" };

type ActionCard = {
  id: number;
  title: string;
  detail: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  state: "needs_ok" | "done" | "running";
};

type ChatLine = { id: number; role: "assistant" | "user"; text: string };
type Suggestion = { label: string; say: string };

type BotIdentity = { name: string; avatarUrl: string };

const IDENTITY_KEY = "ft-bot-identity";

const AVATAR_CHOICES = [
  "/images/avatar-priya.jpg",
  "/images/avatar-maya.jpg",
  "/images/avatar-elena.jpg",
  "/images/avatar-alex.jpg",
  "/images/avatar-marcus.jpg",
];

const DEFAULT_IDENTITY: BotIdentity = {
  name: "Flowy",
  avatarUrl: "/images/avatar-priya.jpg",
};

const VOICE_LANGS: Record<string, string> = {
  en: "en-US",
  yo: "yo-NG",
  fr: "fr-FR",
  es: "es-ES",
  ar: "ar-SA",
  hi: "hi-IN",
};

/** Vanessa's duties + Flowy's abilities, all in one brain. */
const KNOWLEDGE: Array<{ keys: string[]; answer: string }> = [
  {
    keys: ["rent", "space", "$32", "32", "marketplace space"],
    answer:
      "Verified members rent a Marketplace Space for $32 a month. I can open the rental form for you — pick a space, your months and a payment method, then the admin approves it.",
  },
  {
    keys: ["payment", "pay", "bank", "card", "crypto", "paypal"],
    answer:
      "Your payment methods come from the admin panel — bank transfer, international wire, card, crypto and PayPal. The marketplace shows whatever the admin has enabled, and payments can be paused at any time.",
  },
  {
    keys: ["follow", "unfollow", "duplicate"],
    answer:
      "Tap Follow to follow someone, tap Following to unfollow. Every follow is saved with a unique rule in the database, so a fast double-tap can never create two rows.",
  },
  {
    keys: ["gift", "donation", "tip"],
    answer:
      "You can send a gift card or a donation to any creator. I can open Gifts & Donations for you right now.",
  },
  {
    keys: ["sell", "list", "product", "shop", "store"],
    answer:
      "Once your Marketplace Space is active you can list items with a title, description, price and photo. Buyers add them to the cart and check out with your enabled payment methods.",
  },
  {
    keys: ["admin", "approve", "request", "moderator"],
    answer:
      "When someone asks to rent a space, the request appears in the Admin panel under Space rent requests, and every admin and moderator gets a notification. I can open that panel for you.",
  },
  {
    keys: ["report", "spam", "scam", "fake", "safety", "block"],
    answer:
      "You can report a profile or a post from its menu. Our moderators review every report, and you can block a member at any time. I can also open the moderation queue for admins.",
  },
  {
    keys: ["password", "login", "sign in", "account", "locked"],
    answer:
      "Use the account menu to sign in or switch accounts. If you are locked out, contact a moderator — admins can restore access from the Admin panel.",
  },
  {
    keys: ["notification", "bell", "alert"],
    answer:
      "The bell shows your notifications. Tap it to open the list, and use the X button — or tap outside, or press Escape — to close it again.",
  },
  {
    keys: ["hello", "hi", "hey", "good morning", "good evening"],
    answer:
      "Hello! I can help with the marketplace, space rentals, payment methods, follows, gift cards, safety reports and your account. What would you like to do first?",
  },
];

const ALL_SUGGESTIONS: Suggestion[] = [
  { label: "Rent a space", say: "I want to rent a marketplace space" },
  { label: "Payment methods", say: "What payment methods can buyers use?" },
  { label: "How follows work", say: "How does the follow button work?" },
  { label: "List a product", say: "How do I list a product?" },
  { label: "Report a problem", say: "How do I report a scam?" },
];

let idCounter = 1;
const nextId = () => idCounter++;

export function FlowyAssistant({
  viewer,
  onNavigate,
}: {
  viewer: SafeUser | null;
  onNavigate: (view: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [cards, setCards] = useState<ActionCard[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>(ALL_SUGGESTIONS);
  const [input, setInput] = useState("");
  const [muted, setMuted] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState("en");

  // editable identity
  const [identity, setIdentity] = useState<BotIdentity>(DEFAULT_IDENTITY);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(DEFAULT_IDENTITY.name);

  const recRef = useRef<any>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(IDENTITY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BotIdentity>;
        setIdentity({
          name: parsed.name?.trim() || DEFAULT_IDENTITY.name,
          avatarUrl: parsed.avatarUrl || DEFAULT_IDENTITY.avatarUrl,
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

  const saveIdentity = () => {
    const next: BotIdentity = {
      name: draftName.trim() || DEFAULT_IDENTITY.name,
      avatarUrl: identity.avatarUrl,
    };
    setIdentity(next);
    setEditing(false);
    try {
      window.localStorage.setItem(IDENTITY_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const botName = identity.name;

  const speak = useCallback(
    (text: string) => {
      if (muted || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = VOICE_LANGS[lang] ?? "en-US";
      utter.rate = 1;
      utter.pitch = 1.05;
      window.speechSynthesis.speak(utter);
    },
    [muted, lang]
  );

  useEffect(() => {
    boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: "smooth" });
  }, [lines, steps, cards]);

  const pushLine = useCallback((role: ChatLine["role"], text: string) => {
    setLines((prev) => [...prev, { id: nextId(), role, text }]);
  }, []);

  const runSteps = useCallback(async (labels: string[]) => {
    const created: Step[] = labels.map((label) => ({ id: nextId(), label, state: "active" as const }));
    setSteps(created);
    for (const step of created) {
      await new Promise((r) => setTimeout(r, 380));
      setSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, state: "done" as const } : s)));
    }
  }, []);

  const addCard = useCallback((card: Omit<ActionCard, "id" | "state">) => {
    setCards((prev) => [...prev, { ...card, id: nextId(), state: "needs_ok" }]);
  }, []);

  const confirmCard = useCallback(
    async (id: number) => {
      setCards((prev) => prev.map((c) => (c.id === id ? { ...c, state: "running" } : c)));
      const card = cards.find((c) => c.id === id);
      try {
        await card?.onConfirm();
        setCards((prev) => prev.map((c) => (c.id === id ? { ...c, state: "done" } : c)));
        speak("Done. " + (card?.title ?? ""));
      } catch {
        speak("Sorry, that did not work. Please try again.");
      }
    },
    [cards, speak]
  );

  const think = useCallback(
    async (raw: string) => {
      const text = raw.toLowerCase();
      setBusy(true);
      setSuggestions([]);

      await runSteps(["Heard you", "Thinking it through", "Checking your app", "Preparing an answer"]);

      const hit = KNOWLEDGE.find((k) => k.keys.some((key) => text.includes(key)));
      const firstName = viewer?.displayName.split(" ")[0] ?? "there";

      if (text.includes("rent") || text.includes("space")) {
        pushLine(
          "assistant",
          `I can start a space rental for you, ${firstName}. Verified spaces are $32 a month and the admin approves every request. Shall I open the rental form?`
        );
        addCard({
          title: "Rent a Marketplace Space",
          detail: "$32 / month · admin approval needed",
          confirmLabel: "Open rental form",
          onConfirm: () => onNavigate("marketplace"),
        });
        setSuggestions([
          { label: "Payment methods", say: "What payment methods can buyers use?" },
          { label: "List a product", say: "How do I list a product?" },
        ]);
        speak(`I can start a space rental for you. It is thirty two dollars a month, and the admin approves every request.`);
      } else if (text.includes("gift") || text.includes("donat")) {
        pushLine("assistant", "I can open Gifts & Donations so you can send a gift card or a tip to a creator.");
        addCard({
          title: "Send a gift card",
          detail: "Choose a creator, amount and note",
          confirmLabel: "Open gifts",
          onConfirm: () => onNavigate("gifts"),
        });
        setSuggestions([{ label: "Rent a space", say: "I want to rent a marketplace space" }]);
        speak("I can open gifts and donations for you.");
      } else if (text.includes("admin") || text.includes("approve") || text.includes("moderator")) {
        pushLine(
          "assistant",
          "Rent requests wait in the Admin panel under Space rent requests. Every admin and moderator also gets a notification."
        );
        addCard({
          title: "Open Admin panel",
          detail: "See pending space rent requests",
          confirmLabel: "Open admin",
          onConfirm: () => onNavigate("admin"),
        });
        speak("Rent requests are waiting in your admin panel. I can open it for you.");
      } else if (hit) {
        pushLine("assistant", hit.answer);
        speak(hit.answer);
        setSuggestions(ALL_SUGGESTIONS.slice(0, 3));
      } else {
        pushLine(
          "assistant",
          `I do not know that one yet, ${firstName}. I can help with the marketplace, space rentals, payment methods, follows, gift cards, safety reports and your account.`
        );
        speak("I do not know that one yet. I can help with the marketplace, space rentals, payment methods, follows, gift cards, safety reports and your account.");
        setSuggestions(ALL_SUGGESTIONS);
      }

      setBusy(false);
    },
    [addCard, pushLine, runSteps, speak, viewer?.displayName, onNavigate]
  );

  const handleSend = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setInput("");
    pushLine("user", clean);
    await think(clean);
  };

  const startListening = () => {
    if (typeof window === "undefined") return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      pushLine("assistant", "Voice input is not supported in this browser. You can still type.");
      return;
    }
    const rec = new SR();
    rec.lang = VOICE_LANGS[lang] ?? "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? "";
      if (spoken) void handleSend(spoken);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopListening = () => {
    recRef.current?.stop?.();
    setListening(false);
  };

  const openAssistant = () => {
    setOpen(true);
    setEditing(false);
    setDraftName(identity.name);
    if (lines.length === 0) {
      const greeting = `Good to see you${viewer ? `, ${viewer.displayName.split(" ")[0]}` : ""}. I am ${botName}. I can set up your shop, start a space rental, check payment methods, send a gift card or help with a safety report. What should we do?`;
      pushLine("assistant", greeting);
      speak(greeting);
    }
  };

  return (
    <>
      {/* same spot Vanessa used to be: floating, bottom right */}
      <button
        type="button"
        onClick={openAssistant}
        aria-label={`Open ${botName} assistant`}
        className="fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg transition hover:bg-[#1D4ED8] md:bottom-6 md:right-6 cursor-pointer"
      >
        <Bot className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 sm:inset-auto sm:bottom-6 sm:right-6 sm:top-auto">
          <div className="sm:hidden" onClick={() => setOpen(false)}>
            <div className="fixed inset-0 bg-slate-900/50" />
          </div>

          <div className="relative flex h-dvh w-full flex-col bg-white sm:h-[620px] sm:w-[390px] sm:rounded-2xl sm:shadow-2xl">
            {/* header with editable identity */}
            <header className="shrink-0 border-b border-slate-200 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={identity.avatarUrl}
                    alt={botName}
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-indigo-100"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{botName}</p>
                    <p className="text-[10px] font-medium text-emerald-600">
                      {listening ? "Listening…" : muted ? "Voice off" : "Voice on"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing((e) => !e);
                      setDraftName(identity.name);
                    }}
                    aria-label="Change name and avatar"
                    title="Change name and avatar"
                    className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    aria-label="Assistant language"
                    className="h-7 rounded-full border border-slate-200 bg-white px-1.5 text-[10px] font-bold text-slate-700 cursor-pointer"
                  >
                    {Object.keys(VOICE_LANGS).map((code) => (
                      <option key={code} value={code}>
                        {code.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? "Unmute" : "Mute"}
                    className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 cursor-pointer"
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close assistant"
                    className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* identity editor */}
              {editing && (
                <div className="mt-2.5 space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5">
                  <label className="block text-[10px] font-bold text-slate-600">Assistant name</label>
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={24}
                    placeholder="Flowy"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                  <label className="block text-[10px] font-bold text-slate-600">Avatar</label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVATAR_CHOICES.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setIdentity((prev) => ({ ...prev, avatarUrl: url }))}
                        aria-label={`Choose avatar`}
                        className={`h-9 w-9 overflow-hidden rounded-full border-2 transition cursor-pointer ${
                          identity.avatarUrl === url ? "border-[#2563EB]" : "border-transparent"
                        }`}
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={saveIdentity}
                      className="flex-1 rounded-full bg-[#2563EB] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="flex-1 rounded-full border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </header>

            {/* conversation */}
            <div ref={boxRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
              {lines.map((line) => (
                <div key={line.id} className={`flex ${line.role === "user" ? "justify-end" : "justify-start"}`}>
                  <p
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                      line.role === "user"
                        ? "bg-[#2563EB] text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-900"
                    }`}
                  >
                    {line.text}
                  </p>
                </div>
              ))}

              {steps.length > 0 && (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-2.5">
                  {steps.map((step) => (
                    <div key={step.id} className="flex items-center gap-2 py-0.5 text-[11px]">
                      {step.state === "done" ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <span className="h-3 w-3 animate-pulse rounded-full border border-indigo-400 border-t-transparent" />
                      )}
                      <span className={step.state === "done" ? "text-slate-600" : "font-semibold text-indigo-700"}>
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {cards.map((card) => (
                <div
                  key={card.id}
                  className={`rounded-xl border p-3 ${
                    card.state === "done" ? "border-emerald-200 bg-emerald-50" : "border-blue-200 bg-blue-50/60"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{card.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">{card.detail}</p>
                  <div className="mt-2 flex items-center gap-2">
                    {card.state === "done" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <Check className="h-3 w-3" /> Done
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void confirmCard(card.id)}
                          disabled={card.state === "running"}
                          className="rounded-full bg-[#2563EB] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                        >
                          {card.state === "running" ? "Working…" : card.confirmLabel}
                        </button>
                        <span className="text-[10px] text-slate-500">Needs your OK</span>
                      </>
                    )}
                  </div>
                </div>
              ))}

              {suggestions.length > 0 && !busy && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => void handleSend(s.say)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-[#2563EB] cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" />
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* controls */}
            <footer className="shrink-0 space-y-2 border-t border-slate-200 bg-white px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={listening ? stopListening : startListening}
                  aria-label={listening ? "Stop listening" : `Talk to ${botName}`}
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-white transition cursor-pointer ${
                    listening ? "animate-pulse bg-rose-500" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
                  }`}
                >
                  {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>
                <span className="text-[10px] text-slate-500">
                  {listening ? "Speak now — I am listening" : "Tap the mic and speak"}
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend(input);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Or type to ${botName}…`}
                  className="h-9 flex-1 rounded-full border border-slate-200 px-3.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!input.trim() || busy}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2563EB] text-white transition hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  {busy ? (
                    <span className="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </button>
              </form>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
