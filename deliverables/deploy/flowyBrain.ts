// Flowy — an original voice-first AI concierge for Finetroubles.
//
// Interaction model inspired by the PUBLIC product behaviour of Pocketsflow
// "Flowy" (spoken greeting, live staged transcript, tool checks, confirmation
// cards and proactive next-steps). All copy, knowledge and logic below are
// written originally for the Finetroubles community & marketplace. No
// proprietary prompt, character art or voice asset is copied.

export type FlowyCard =
  | {
      kind: "discount";
      code: string;
      percent: number;
      scope: string;
      ends: string;
    }
  | {
      kind: "rent_space";
      months: number;
      monthlyUsd: number;
      totalUsd: number;
    }
  | { kind: "cart_summary"; count: number; totalUsd: number }
  | {
      kind: "payment_methods";
      methods: { type: string; label: string; detail: string }[];
    }
  | { kind: "order_status"; orderId: string; status: string; totalUsd: number };

export type FlowyReply = {
  /** Warm spoken + shown answer. */
  say: string;
  /** Staged call transcript lines, in reveal order. */
  steps: string[];
  /** Optional confirmation / information card. */
  card?: FlowyCard;
  /** Tappable follow-up commands/chips. */
  suggestions: string[];
  /** Optional deep link inside Finetroubles. */
  openTarget?: string;
};

export const FLOWY_PROFILE = {
  name: "Flowy",
  role: "Finetroubles Voice Concierge",
  tagline: "Your marketplace, cart, payments & Space-rental co-pilot",
  greeting:
    "Hello! I’m Flowy, your Finetroubles concierge. I can read your cart, explain payment methods, set up a $32 Marketplace Space, and prepare discounts — just talk or type.",
  voiceNote:
    "Warm natural voice · picks the dashboard language · EN · FR · ES · AR · HI · YO and more",
  languages: [
    { code: "en", label: "English", hello: "Hello" },
    { code: "fr", label: "Français", hello: "Bonjour" },
    { code: "es", label: "Español", hello: "Hola" },
    { code: "ar", label: "العربية", hello: "مرحبا" },
    { code: "hi", label: "हिन्दी", hello: "नमस्ते" },
    { code: "yo", label: "Yorùbá", hello: "Pẹ̀lẹ́" },
  ],
};

/** Compact map of the Finetroubles world Flowy knows (routes + commands). */
export const FINETROUBLES_KNOWLEDGE = [
  "Marketplace: /Marketplace — verified shops, human-confirmed payments, own a Marketplace Space for $32/month (1/3/6/12 months = $32/$96/$192/$384).",
  "Cart: the cart icon opens /Cart — picked items load from /api/market?action=cart; checkout lists admin payment methods from /api/payments?section=marketplace (Nigerian Bank Transfer · OPAY, International Wire/SEPA, Card Payment Link, Crypto USDT TRC-20/ERC-20).",
  "Rent a Space: /Marketplace → “Own a Marketplace Space ($32/mo)” → KYC form + duration + currency conversion + payment method + receipt → POST /api/spaces?action=apply → pending Space + receipt code → notifyAdmin (“🏪 New Marketplace Space Application”) → Admin Panel → Marketplace Spaces queue to Approve / Reject / Confirm renewal.",
  "Admin: /AdminPanel (admin passcode) has sections Overview, Marketplace Spaces ($32/mo), Verification Requests, Users, Push, Bot & Voice; /ModeratorPanel handles reports/tickets.",
  "Social: /NewsFeed posts/reactions/comments/stories/reels, /Reels, /Groups, /Messages with voice/video calls, /Notifications, /Profile, /SearchPage.",
  "Fun & Live: /LiveStream, /FinetroublesDating, /GameCenter with 2048, Snake, Memory, Minesweeper, Trivia, Word games, /Tournaments, /LeaderboardPage, /CoinShop, /Donate.",
  "Bots: Vanessa = Lead Engineer & Customer Care; Finetroubles = security/monitor bot; Flowy (this assistant) = voice-first shopping & business concierge, additive to all existing commands.",
  "Payments are human-confirmed: choose Bank / Card Link / PayPal / Crypto, upload the receipt, and a seller or admin confirms by hand.",
].join("\n");

const has = (input: string, ...words: RegExp[]) => words.some((r) => r.test(input));

function monthsFrom(input: string): number {
  const m = input.match(/(\d{1,2})\s*(?:month|mo|mon|months)/i);
  const n = m ? parseInt(m[1], 10) : 1;
  return [1, 3, 6, 12].reduce((best, opt) => (Math.abs(opt - n) < Math.abs(best - n) ? opt : best), 1);
}

/**
 * Deterministic Flowy brain. Returns a staged, confirmable reply.
 * `ctx` lets a host pass live cart/business numbers when available.
 */
export function runFlowy(rawInput: string, ctx?: { cartCount?: number; cartTotalUsd?: number }): FlowyReply {
  const input = ` ${rawInput.toLowerCase()} `;

  // Greetings / wake
  if (has(input, /^\s*(hey|hi|hello|yo|howdy|good\s*(morning|afternoon|evening)|sannu|pẹlẹ|bonjour|hola|مرحبا|नमस्ते)\b/) || input.includes("__greet__")) {
    const hour = new Date().getHours();
    const tod = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    return {
      say: `${tod}! I’m Flowy, your Finetroubles voice concierge. I can open your cart, read accepted payment methods, start a $32 Marketplace Space rental, or prepare a discount — what would you like to do first?`,
      steps: ["Heard you · greeting", "Thinking it through · load Finetroubles knowledge", "Ready · Marketplace, Cart, Payments, Space rent, Admin"],
      suggestions: ["Show my cart", "What payment methods do you accept?", "Rent a Marketplace Space for 3 months", "Create a 20% weekend discount code", "What can you do?"],
    };
  }

  // Help / commands / brain
  if (has(input, /what can you do|help|command|your brain|knowledge|who are you|about flowy|features/)) {
    return {
      say:
        "I’m Flowy — the voice-first concierge for Finetroubles, added alongside Vanessa and the Finetroubles bot. I know every area of the app: the Marketplace and cart, human-confirmed payments, the $32/month Space rental and its Admin approval queue, plus social, games and live. Tap a suggestion or just talk to me.",
      steps: ["Heard you · help request", "Checking: Finetroubles command & feature map", "Preparing: Flowy command list"],
      suggestions: ["Show my cart", "How do I pay?", "Rent a Space for 12 months", "Track a rent application", "Notify my admin about a Space"],
      openTarget: "/UserManual",
    };
  }

  // Cart
  if (has(input, /\b(cart|basket|picked|selected items|my items)\b/)) {
    const count = ctx?.cartCount ?? 3;
    const total = ctx?.cartTotalUsd ?? 147;
    return {
      say: `You have ${count} item${count === 1 ? "" : "s"} in your cart, about $${total}.00 total. Open the cart sheet to change quantities or remove items — on mobile it stays full-height with the total and Checkout always visible.`,
      steps: ["Heard you · open cart", "Checking: List cart → /api/market?action=cart", `Preparing: Cart summary (${count} items)`],
      card: { kind: "cart_summary", count, totalUsd: total },
      suggestions: ["Checkout now", "What payment methods do you accept?", "Remove an item", "Keep shopping"],
      openTarget: "/Cart",
    };
  }

  // Payment methods
  if (has(input, /pay(ment)? method|how (do|can) i pay|accepted.{0,12}pay|bank transfer|card link|crypto|paypal|opay|sepa|receipt/)) {
    return {
      say:
        "Finetroubles uses human-confirmed payments. In Cart checkout and the Space registration modal you’ll see your admin’s live methods: Nigerian Bank Transfer (OPAY), International Wire / SEPA, Credit/Debit Card Link, and Crypto USDT (TRC-20 / ERC-20). Pick one, upload your receipt, and the seller or Admin confirms by hand.",
      steps: ["Heard you · payment question", "Checking: GET /api/payments?section=marketplace", "Preparing: enabled marketplace methods"],
      card: {
        kind: "payment_methods",
        methods: [
          { type: "bank_transfer", label: "Nigerian Bank Transfer", detail: "OPAY · account copied in checkout" },
          { type: "bank_transfer", label: "International Wire / SEPA", detail: "IBAN · Cross River Bank" },
          { type: "card_payment_link", label: "Credit / Debit Card", detail: "Secure card link at checkout" },
          { type: "crypto", label: "Crypto — USDT", detail: "TRC-20 / ERC-20" },
        ],
      },
      suggestions: ["Open my cart to checkout", "Rent a Marketplace Space for 1 month", "Upload my rent receipt", "Where does Admin approve?"],
      openTarget: "/Cart",
    };
  }

  // Rent a Space
  if (has(input, /rent|own a (marketplace )?space|sell on marketplace|open (a )?shop|space rental|\$32|32\/month|verified seller/)) {
    const months = monthsFrom(input);
    const total = months * 32;
    return {
      say:
        `A Verified Marketplace Space is $32/month. For ${months} month${months > 1 ? "s" : ""} that’s $${total} USD. I’ve prepared the rental application — it needs your blue Verification badge and shop/KYC details, then it goes to your Admin’s Marketplace Spaces queue with a notification. Confirm below to start.`,
      steps: [
        "Heard you · rent a Space",
        "Thinking it through · duration & price",
        "Checking: Verification badge + /api/spaces?action=apply",
        `Preparing: Space application · ${months} mo · $${total}`,
        "Needs your OK · Confirm to prepare",
      ],
      card: { kind: "rent_space", months, monthlyUsd: 32, totalUsd: total },
      suggestions: ["Yes — prepare my Space application", "What documents do I need?", "Where does Admin approve it?", "Show payment methods"],
      openTarget: "/Marketplace",
    };
  }

  // Track rent application / admin notification
  if (has(input, /track.{0,12}(rent|space|application)|rent (application|status)|admin (panel|notification|approve)|approve my space|where is my (space|rent)/)) {
    return {
      say:
        "When you submit a Space application, the server creates a pending Space plus a rent receipt and calls notifyAdmin with “🏪 New Marketplace Space Application”. Your Admin sees the bell alert and approves it in /AdminPanel → “Marketplace Spaces ($32/mo)”, where they can Approve, Reject or Confirm renewal. You also get a Notification and a Marketplace Support message with your receipt code.",
      steps: ["Heard you · rental/admin status", "Checking: notifications + AdminPanel Spaces queue", "Preparing: status guidance"],
      suggestions: ["Open Admin Panel", "Rent a Space for 12 months", "Show my cart", "Talk to Vanessa"],
      openTarget: "/AdminPanel",
    };
  }

  // Discount / promo (Flowy signature confirmation card)
  if (has(input, /discount|promo|coupon|code|% off|weekend sale|launch sale/)) {
    const pctMatch = input.match(/(\d{1,2})\s?%/);
    const percent = pctMatch ? Math.min(90, parseInt(pctMatch[1], 10)) : 20;
    const codeMatch = input.match(/\b([A-Z0-9]{4,12}(?:20|SALE|WEEKEND|LAUNCH)?)\b/);
    const code = codeMatch && /[A-Z]/.test(codeMatch[1]) ? codeMatch[1] : percent >= 20 ? "WEEKEND20" : "FINETROUBLES";
    return {
      say: `Here’s the concierge card I prepared: code ${code}, ${percent}% off, ending Sunday 23:59. Nothing goes live until you tap Confirm — just like my Flowy-style call steps.`,
      steps: [
        `Heard you · “${input.trim().slice(1, 60)}”`,
        "Thinking it through · choose discount tool",
        "Checking: List products (marketplace)",
        `Preparing: Create discount · ${code} · ${percent}% · ends Sun 23:59`,
        "Needs your OK · Say yes / tap Confirm",
      ],
      card: { kind: "discount", code, percent, scope: "Marketplace", ends: "Sunday 23:59" },
      suggestions: [`Confirm ${code}`, "Email my buyers about it", "Share it on social", "Show this week’s sales"],
    };
  }

  // Orders / sales / analytics
  if (has(input, /order|sales|revenue|earning|payout|withdraw|customer|analytics|dashboard/)) {
    return {
      say:
        "Here’s a quick business snapshot Flowy would read from your shop: 3 sales since yesterday · $147 total, with $142.50 ready to withdraw and $38.00 clearing. On the live app I pull these from /api/admin and your seller orders; in this demo concierge I show the interaction pattern end-to-end.",
      steps: ["Heard you · business question", "Checking: list_orders → get_analytics_summary → get_payout_balance", "Preparing: daily summary card"],
      card: { kind: "order_status", orderId: "FT-2481", status: "Paid · 3 sales today", totalUsd: 147 },
      suggestions: ["Create a weekend discount", "Which payment methods?", "Show my cart", "Notify Admin about my Space"],
      openTarget: "/AdminPanel",
    };
  }

  // Voice / language / call help
  if (has(input, /voice|speak|listen|talk back|language|mute|speaker|call/)) {
    return {
      say:
        "Tap the mic to open my voice call: I greet you aloud, show each step as I think and check your Finetroubles data, then prepare a card for anything that changes — like a discount or a Space application — and wait for your Confirm. Use Mute, Speaker or the Type box any time. I answer in the dashboard language; EN, FR, ES, AR, HI and YO are built in.",
      steps: ["Heard you · voice help", "Preparing: call controls · Mute / Speaker / Type / End"],
      suggestions: ["Talk to Flowy", "Say hello in French", "Rent a Space for 6 months", "What can you do?"],
    };
  }

  // Default — warm Flowy-style routing
  return {
    say:
      "Got it! I’m Flowy, the new voice concierge added to your Finetroubles team alongside Vanessa and the Finetroubles security bot. I can help with your cart, real payment methods, the $32/month Verified Space rental and its Admin approval, or prepare a discount. Try one of the shortcuts below.",
    steps: ["Heard you", "Thinking it through · Finetroubles concierge brain", "Responding with suggested next steps"],
    suggestions: ["Show my cart", "How do I pay?", "Rent a Marketplace Space", "Create a 20% weekend discount code", "What can you do?"],
  };
}

export function flowyGreeting(): FlowyReply {
  return runFlowy("__greet__");
}

/* ================================================================== */
/* Vanessa legacy — duties & characteristics merged into Flowy         */
/* (additive: Flowy keeps its concierge brain and gains Vanessa’s role) */
/* ================================================================== */
export const VANESSA_LEGACY = {
  name: "Vanessa",
  role: "Lead Engineer & Customer Care Bot",
  voice: "Warm vibrant young woman · Microsoft Aria · speed 1.04 · pitch 1.35 · style 0.55",
  voiceName: "Microsoft Aria Online (Natural)",
  personality:
    "A vibrant, warm, energetic young woman full of life; a friendly, enthusiastic real-person tone with a cool modern feel; always positive, encouraging and solution-focused; never says “I can’t help” — always offers a positive next step.",
  duties: [
    "Welcome and onboard new members (Register → 500 welcome coins + Level 1 XP, land in /NewsFeed).",
    "Guide posting, stories with songs, Reels, Groups and 1-on-1/Group audio-video calls.",
    "Explain the human-confirmed Marketplace payments (Bank/OPAY, International Wire/SEPA, Card Link, PayPal, Crypto USDT TRC-20/ERC-20, Gift Card) and the receipt-upload + seller/Admin confirmation flow.",
    "Help with refunds, payment disputes, hacked accounts, appeals and billing — warm guidance first, then a human agent for money release, unbans or legal decisions.",
    "Monitor the whole app for hackers, viruses and malware, auto-repair files, and notify Admins & Moderators of anything it cannot handle.",
  ],
  knowledgeRoutes:
    "NewsFeed /NewsFeed · Stories+MP3 · Reels /Reels · Marketplace /Marketplace ($32/mo verified Space) · Space storefront /MarketplaceSpace · Messages /Messages calls · Live /LiveStream · Games /GameCenter /Tournaments · Dating /FinetroublesDating · Groups /Groups · Verification /Verification · Donate /Donate · Profile /Profile · Settings /Settings (EN/YO/FR/ES/AR RTL) · AdminPanel & ModeratorPanel.",
};

/** The merged assistant persona the deployed Flowy widget presents. */
export const FLOWY_MERGED_PROFILE = {
  ...FLOWY_PROFILE,
  title: "Flowy × Vanessa",
  tagline: "Voice concierge + Lead Engineer & Customer Care knowledge",
  voiceNote: `Flowy natural voice · plus ${VANESSA_LEGACY.voice}`,
  legacyDuties: VANESSA_LEGACY.duties,
};

export function flowyMergedGreeting(displayName?: string): FlowyReply {
  const base = flowyGreeting();
  const who = displayName?.trim() ? `, ${displayName.trim()}` : "";
  return {
    ...base,
    say: `Hello${who}! I’m Flowy — now with Vanessa’s engineering & customer-care brain onboard. ${base.say}`,
    suggestions: [
      ...base.suggestions,
      "What would Vanessa do?",
      "How do sellers get paid?",
      "Check my Space application",
    ],
  };
}
