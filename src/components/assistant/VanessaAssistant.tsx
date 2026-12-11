"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronRight,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { SafeUser } from "@/lib/auth";

/**
 * Vanessa Pro — a Flowy-style voice assistant for Finetroubles.
 *
 * What it copies in *capability* (not brand):
 *  - greets you by name and speaks out loud
 *  - you can talk back (speech recognition) or type
 *  - it "thinks out loud" in visible steps: Heard you -> Thinking -> Checking -> Preparing
 *  - every change is an ACTION CARD that waits for your OK before it runs
 *  - after acting it suggests what to do next
 *  - speaks several languages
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

type ChatLine = {
  id: number;
  role: "assistant" | "user";
  text: string;
};

type Suggestion = { label: string; say: string };

const VOICE_LANGS: Record<string, string> = {
  en: "en-US",
  yo: "yo-NG",
  fr: "fr-FR",
  es: "es-ES",
  ar: "ar-SA",
  hi: "hi-IN",
};

const KNOWLEDGE: Array<{ keys: string[]; answer: string }> = [
  {
    keys: ["rent", "space", "$32", "32", "marketplace space"],
    answer:
      "Verified members rent a Marketplace Space for $32 a month. Tap 'Own a Marketplace Space', pick a space, choose your months and payment method, and the admin is notified to approve it.",
  },
  {
    keys: ["payment", "pay", "bank", "card", "crypto", "paypal"],
    answer:
      "Your payment methods come from the admin panel: bank transfer, international wire, card, crypto and PayPal. The marketplace shows whatever the admin has enabled, and the admin can pause payments at any time.",
  },
  {
    keys: ["follow", "unfollow", "duplicate"],
    answer:
      "Tap Follow to follow someone, tap Following to unfollow. Follows are saved with a unique rule in the database, so a fast double-tap can never create two rows.",
  },
  {
    keys: ["gift", "donation", "tip"],
    answer:
      "You can send a gift card or a donation to any creator from the Gifts & Donations section. Pick a person, choose an amount and add a note.",
  },
  {
    keys: ["sell", "list", "product", "shop"],
    answer:
      "Once your Marketplace Space is active you can list items with a title, description, price and photo. Buyers add them to the cart and check out with your enabled payment methods.",
  },
  {
    keys: ["admin", "approve", "request"],
    answer:
      "When someone asks to rent a space, the request appears in the Admin panel under 'Space rent requests', and every admin and moderator gets a notification. You can approve or reject it there.",
  },
  {
    keys: ["hello", "hi", "hey", "good morning", "good evening"],
    answer:
      "Hello! I can explain the marketplace, start a space rental, check your shop, or send a gift card. What would you like to do first?",
  },
];

const ALL_SUGGESTIONS: Suggestion[] = [
  { label: "Rent a space", say: "I want to rent a marketplace space" },
  { label: "Payment methods", say: "What payment methods can buyers use?" },
  { label: "How follows work", say: "How does the follow button work?" },
  { label: "List a product", say: "How do I list a product?" },
];

let idCounter = 1;
const nextId = () => idCounter++;

export function VanessaAssistant({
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

  const recRef = useRef<any>(null);
  const boxRef = useRef<HTMLDivElement>(null);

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
      await new Promise((r) => setTimeout(r, 420));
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

  /** The "brain": match intent, answer, offer an action card, suggest next steps. */
  const think = useCallback(
    async (raw: string) => {
      const text = raw.toLowerCase();
      setBusy(true);
      setSuggestions([]);

      await runSteps(["Heard you", "Thinking it through", "Checking your app", "Preparing an answer"]);

      const hit = KNOWLEDGE.find((k) => k.keys.some((key) => text.includes(key)));

      if (text.includes("rent") || text.includes("space")) {
        pushLine(
          "assistant",
          "I can start a space rental for you. Verified spaces are $32 a month, and the admin approves every request. Shall I open the rental form?"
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
        speak("I can start a space rental for you. It is thirty two dollars a month, and the admin approves every request.");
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
      } else if (text.includes("admin") || text.includes("approve") || text.includes("request")) {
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
          `I do not know that one yet, ${viewer?.displayName.split(" ")[0] ?? "there"}. I can help with the marketplace, space rentals, payment methods, follows and gift cards.`
        );
        speak("I do not know that one yet. I can help with the marketplace, space rentals, payment methods, follows and gift cards.");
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
    if (lines.length === 0) {
      const greeting = `Good to see you${viewer ? `, ${viewer.displayName.split(" ")[0]}` : ""}. I am Vanessa. I can set up your shop, start a space rental, check payment methods or send a gift card. What should we do?`;
      pushLine("assistant", greeting);
      speak(greeting);
    }
  };

  return (
    <>
      {/* floating launcher */}
      <button
        type="button"
        onClick={openAssistant}
        aria-label="Open Vanessa assistant"
        className="fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg transition hover:bg-[#1D4ED8] md:bottom-6 md:right-6 cursor-pointer"
      >
        <Bot className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 sm:inset-auto sm:bottom-6 sm:right-6 sm:top-auto">
          <div className="sm:hidden" onClick={() => setOpen(false)}>
            <div className="fixed inset-0 bg-slate-900/50" />
          </div>

          <div className="relative flex h-dvh w-full flex-col bg-white sm:h-[600px] sm:w-[380px] sm:rounded-2xl sm:shadow-2xl">
            {/* call header */}
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50">
                  <Bot className="h-4 w-4 text-indigo-600" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Vanessa</p>
                  <p className="text-[10px] font-medium text-emerald-600">
                    {listening ? "Listening…" : muted ? "Voice off" : "Voice on"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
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
            </header>

            {/* conversation + thinking steps */}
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
                    card.state === "done"
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-blue-200 bg-blue-50/60"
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

            {/* voice + type controls */}
            <footer className="shrink-0 space-y-2 border-t border-slate-200 bg-white px-3 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={listening ? stopListening : startListening}
                  aria-label={listening ? "Stop listening" : "Talk to Vanessa"}
                  className={`flex h-11 w-11 items-center justify-center rounded-full text-white transition cursor-pointer ${
                    listening ? "bg-rose-500 animate-pulse" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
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
                  placeholder="Or type to Vanessa…"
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
