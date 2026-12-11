"use client";

/**
 * Finetroubles — in-app manual.
 *
 * Shown on every member's profile page (Guide tab), on store pages, and
 * publicly at /Manual (linked from the homepage). Because it is one shared
 * component with a version stamp + changelog, every member — including brand
 * new ones — always sees the current guide, and it updates automatically
 * whenever a new feature ships.
 */

import { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  Store,
  User as UserIcon,
  Download,
  Share2,
  ShoppingBag,
  MessageCircle,
  Sparkles,
  Camera,
  ShieldCheck,
} from "lucide-react";

export const MANUAL_VERSION = "3.0";
export const MANUAL_UPDATED = "December 2026";

const CHANGELOG: Array<{ v: string; date: string; items: string[] }> = [
  {
    v: "3.0",
    date: "December 2026",
    items: [
      "Product stock status & quantity left on listings",
      "Reactions and comments on products",
      "Share products & stores to Newsfeed, Wall or social networks (branded)",
      "In-app manual on every profile, store page and the homepage",
      "Android / iOS / APK install page",
      "Story insights: who viewed, liked, reacted & replied",
      "Fullscreen video calls, Buzz, read receipts, chat heads",
      "Draggable Flowy voice concierge with your recorded voice",
      "Store photo editing for sellers and admins",
      "Photo & video posts on profile walls with a fixed Media tab",
      "Six new themes including Deep Navy",
    ],
  },
];

type Section = {
  id: string;
  title: string;
  icon: React.ReactNode;
  audience: "member" | "store" | "all";
  steps: string[];
};

const SECTIONS: Section[] = [
  {
    id: "start",
    title: "1. Getting started",
    icon: <UserIcon className="h-4 w-4" />,
    audience: "all",
    steps: [
      "Tap Register, fill in your name, username, email and password. You instantly get 500 welcome coins and Level 1 XP.",
      "Sign in any time at /login with your email or username. Forgot your password? Reset it instantly from the same page.",
      "Personalise your profile: upload a profile photo and a cover photo, write your bio, and add your location and website.",
      "Pick your language (English, Yorùbá, Français, Español, العربية) and light/dark theme from Settings.",
    ],
  },
  {
    id: "feed",
    title: "2. Newsfeed, posts & stories",
    icon: <Sparkles className="h-4 w-4" />,
    audience: "member",
    steps: [
      "Post text, photos or videos from the composer on your Newsfeed. Add hashtags so others can find your post.",
      "React to posts with 👍 ❤️ 😂 🔥 and leave comments. Premium coin posts unlock with coins.",
      "Add a story with a photo or video — you can attach a song to it. Stories last 24 hours and then disappear.",
      "If you posted the story, tap the insights icon (📊) to see exactly who viewed it, who reacted, and read every reply.",
      "Reply to anyone's story from the reply box at the bottom — the owner is notified.",
    ],
  },
  {
    id: "chat",
    title: "3. Messages, calls & chat heads",
    icon: <MessageCircle className="h-4 w-4" />,
    audience: "member",
    steps: [
      "Search any member by name or @username in Messages, or meet new people in “People you may know”.",
      "Send text, photos, videos, stickers and voice notes. Long-press 👍 to react, and use 📣 Buzz to nudge a friend.",
      "Start audio or video calls — video calls open edge-to-edge full screen like WhatsApp. Group calls supported.",
      "Ticks show your message status: one tick = sent, double blue tick = read.",
      "Floating chat heads pop up only when someone actually messages you. Turn them off in Settings → Chat display.",
      "Set your availability (Available / Busy / Away / Invisible) from the status bar at the top of Messages.",
      "Block or unblock a member from their profile — blocked members cannot message you in either direction.",
      "Flowy, your voice concierge, floats on screen. Drag her anywhere so she never blocks your view.",
    ],
  },
  {
    id: "buy",
    title: "4. Buying on the Marketplace",
    icon: <ShoppingBag className="h-4 w-4" />,
    audience: "member",
    steps: [
      "Browse the Marketplace by category or search. Each product shows the price, the seller's verified badge, and whether it is in stock with how many are left.",
      "Open a product to read the full description, see photos, reactions, comments and reviews, then tap Add to cart.",
      "Open your cart — on mobile it stays full-height so the total and checkout button are always visible.",
      "Choose a payment option (tap it to open the account details, instructions and slip upload), pay by bank transfer, card link, PayPal, crypto or gift card, then upload your payment slip.",
      "Every payment is confirmed by a human. The seller marks it paid, and you can download your receipt.",
      "React ❤️ and comment on products so other buyers can see what you think.",
    ],
  },
  {
    id: "sell",
    title: "5. Store owners — run your shop",
    icon: <Store className="h-4 w-4" />,
    audience: "store",
    steps: [
      "Get the blue verification badge first (Verification page, paid plan, admin-approved).",
      "Apply for a Marketplace Space ($32/month). Choose 1, 3, 6 or 12 months, pay, and upload your receipt. Admin approves it and your rent clock starts.",
      "Upload your shop photo, passport photo and valid ID during the application — Admin reviews these documents.",
      "Once approved, open your store and tap List Product. Add photos, a clear description, the price, and set whether it is in stock and how many are left — buyers see all of it.",
      "Edit your store photo any time from the store header. Admins can also update it for you and you'll be notified.",
      "Track Sales History and Customer Reviews inside your store. Reply to product comments to build trust.",
      "Renew before expiry — you get a reminder 7 days before. If it expires, your store is locked until you renew.",
      "Share products or your whole store to the Newsfeed, your Wall, or to WhatsApp, Facebook, X and Telegram. Every share carries the Finetroubles logo and link so buyers know where it came from.",
    ],
  },
  {
    id: "share",
    title: "6. Sharing products, stores & posts",
    icon: <Share2 className="h-4 w-4" />,
    audience: "all",
    steps: [
      "Tap Share on any product, store or post and choose where it goes: your Newsfeed, your Wall, or outside the app.",
      "Outside options include WhatsApp, Facebook, X (Twitter), Telegram, or copying the link.",
      "Every share carries the Finetroubles logo, the product photo and a direct link — anyone who clicks lands on the product with the branding visible.",
      "Visitors who are not yet members can view everything, but they must register before they can buy, react, comment or message. The app shows them a friendly “Register to continue” prompt.",
    ],
  },
  {
    id: "wallet",
    title: "7. Coins, games & live",
    icon: <Camera className="h-4 w-4" />,
    audience: "member",
    steps: [
      "Earn coins from games, streaks and rewards. Spend them in the CoinShop or on premium posts.",
      "Play 2048, Snake, Trivia, Memory, Minesweeper, Word Duel and more in the Game Center, and join Tournaments for real coin prizes.",
      "Go Live with video or photo streams, gifts and reactions, or meet new people in Finetroubles Dating.",
      "Create Groups, Pages and Events, and climb the Leaderboard.",
      "Support the platform or a creator from the Donate page (bank, card, PayPal, crypto or gift card).",
    ],
  },
  {
    id: "safety",
    title: "8. Safety & support",
    icon: <ShieldCheck className="h-4 w-4" />,
    audience: "all",
    steps: [
      "Report any post, comment or member from the ⋯ menu — moderators review reports quickly.",
      "Control your privacy in Settings: who can see your friends list, followers, wall, and who can message you.",
      "Vanessa and Finetroubles monitor the platform 24/7 for malware, hacks and abuse, and escalate anything serious to Admin.",
      "Ask Flowy anything by tapping her bubble — she speaks your language and carries Vanessa's customer-care knowledge.",
      "For anything needing a human, use the Requests & Enquiries page or message support — a real person follows up.",
    ],
  },
  {
    id: "install",
    title: "9. Install the app",
    icon: <Download className="h-4 w-4" />,
    audience: "all",
    steps: [
      "Android & desktop (Chrome): open /App and tap Install app — it installs like a native app with its own icon.",
      "iPhone & iPad (Safari): tap Share, then “Add to Home Screen”. The Finetroubles icon appears on your home screen.",
      "An APK package and store listings are available from the /App page for Google Play and the Apple App Store.",
      "The installed app opens straight to your feed and works with push notifications.",
    ],
  },
];

export function AppManual({ initialOpen }: { initialOpen?: string }) {
  const [open, setOpen] = useState<string | null>(initialOpen ?? SECTIONS[0].id);
  const [audience, setAudience] = useState<"all" | "member" | "store">("all");

  const shown = SECTIONS.filter((sec) => audience === "all" || sec.audience === audience || sec.audience === "all");

  return (
    <div className="space-y-4">
      {/* Header card */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-[#13294b] via-[#1c5d99] to-sky-500 p-5 text-white shadow-[0_20px_44px_-22px_rgba(19,41,75,0.8)] dark:border-slate-700 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full bg-white/12 blur-2xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide">
            <BookOpen className="h-3.5 w-3.5" /> Official user manual
          </span>
          <h1 className="mt-2.5 font-display text-[24px] font-black leading-tight sm:text-[30px]">
            How to use Finetroubles
          </h1>
          <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-white/85">
            Everything you need — as a member, as a store owner, and as a visitor. Simple steps, plain language.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[10.5px] font-bold text-white/80">
            <span className="rounded-full bg-white/15 px-2.5 py-1">Version {MANUAL_VERSION}</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1">Updated {MANUAL_UPDATED}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/25 px-2.5 py-1 text-emerald-100">
              <Check className="h-3 w-3" /> Auto-updates with every new feature
            </span>
          </div>
        </div>
      </div>

      {/* Audience switch */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          ["all", "Everything", <BookOpen key="a" className="h-3.5 w-3.5" />],
          ["member", "For members", <UserIcon key="b" className="h-3.5 w-3.5" />],
          ["store", "For store owners", <Store key="c" className="h-3.5 w-3.5" />],
        ] as const).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setAudience(key)}
            aria-pressed={audience === key}
            className={
              "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-[12px] font-extrabold transition active:scale-95 " +
              (audience === key
                ? "border-[var(--ft-brand)] bg-[var(--ft-brand)] text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:text-[var(--ft-brand)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300")
            }
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {/* Sections */}
      <div className="space-y-2.5">
        {shown.map((sec) => {
          const isOpen = open === sec.id;
          return (
            <div key={sec.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : sec.id)}
                aria-expanded={isOpen}
                className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-700/40"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--ft-brand)] text-white">
                  {sec.icon}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-extrabold text-slate-900 dark:text-white">{sec.title}</span>
                <ChevronDown className={"h-4 w-4 shrink-0 text-slate-400 transition " + (isOpen ? "rotate-180" : "")} />
              </button>
              {isOpen ? (
                <ol className="space-y-2.5 border-t border-slate-100 px-4 py-3.5 dark:border-slate-700">
                  {sec.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ft-tint)] text-[10px] font-black text-[var(--ft-brand)]">
                        {i + 1}
                      </span>
                      <span className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">{step}</span>
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Branded footer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center dark:border-slate-700 dark:bg-slate-800/60">
        <p className="font-display text-[15px] font-black tracking-tight text-slate-900 dark:text-white">Finetroubles</p>
        <p className="mt-0.5 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
          finetroubles.vercel.app · Share the moment. Keep the people.
        </p>
        <p className="mt-1.5 text-[10.5px] font-semibold text-slate-400">
          This guide lives on every profile and store page, and updates itself when new features arrive.
        </p>
      </div>
    </div>
  );
}

export default AppManual;
