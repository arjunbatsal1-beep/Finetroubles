export type CurrencyCode = "USD" | "EUR" | "GBP" | "CAD" | "INR";
export type LocaleCode = "en" | "es" | "fr" | "hi";
export type ThemeMode = "daylight" | "sand" | "midnight";

const CURRENCY_CONFIG: Record<CurrencyCode, { symbol: string; rate: number; decimals: number }> = {
  USD: { symbol: "$", rate: 1, decimals: 0 },
  EUR: { symbol: "€", rate: 0.92, decimals: 0 },
  GBP: { symbol: "£", rate: 0.79, decimals: 0 },
  CAD: { symbol: "CA$", rate: 1.38, decimals: 0 },
  INR: { symbol: "₹", rate: 84, decimals: 0 },
};

export const CURRENCIES: CurrencyCode[] = ["USD", "EUR", "GBP", "CAD", "INR"];
export const LOCALES: Array<{ code: LocaleCode; label: string }> = [
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "fr", label: "FR" },
  { code: "hi", label: "HI" },
];

export function formatMoney(priceCentsUsd: number, currency: CurrencyCode = "USD"): string {
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.USD;
  const converted = (priceCentsUsd / 100) * cfg.rate;
  const formatted = Number.isInteger(converted)
    ? converted.toLocaleString("en-US")
    : Math.round(converted).toLocaleString("en-US");
  return `${cfg.symbol}${formatted}`;
}

export const LABELS: Record<
  LocaleCode,
  {
    follow: string;
    following: string;
    unfollow: string;
    saving: string;
    feed: string;
    people: string;
    reels: string;
    shop: string;
    groups: string;
    chat: string;
    whoToFollow: string;
    rentSpace: string;
    perMonth: string;
    searchPlaceholder: string;
    postPlaceholder: string;
    postAction: string;
  }
> = {
  en: {
    follow: "Follow",
    following: "Following",
    unfollow: "Unfollow",
    saving: "Saving…",
    feed: "Feed",
    people: "People",
    reels: "Reels",
    shop: "Shop",
    groups: "Groups",
    chat: "Chat",
    whoToFollow: "Who to Follow",
    rentSpace: "Rent a Verified Space",
    perMonth: "/month",
    searchPlaceholder: "Search people, posts, shops...",
    postPlaceholder: "Share an update, drop, or photo...",
    postAction: "Post",
  },
  es: {
    follow: "Seguir",
    following: "Siguiendo",
    unfollow: "Dejar de seguir",
    saving: "Guardando…",
    feed: "Inicio",
    people: "Personas",
    reels: "Reels",
    shop: "Tienda",
    groups: "Grupos",
    chat: "Chat",
    whoToFollow: "A quién seguir",
    rentSpace: "Alquila tu espacio",
    perMonth: "/mes",
    searchPlaceholder: "Buscar personas, fotos, tiendas...",
    postPlaceholder: "Comparte una novedad o foto...",
    postAction: "Publicar",
  },
  fr: {
    follow: "Suivre",
    following: "Abonné",
    unfollow: "Ne plus suivre",
    saving: "En cours…",
    feed: "Fil",
    people: "Membres",
    reels: "Reels",
    shop: "Boutique",
    groups: "Groupes",
    chat: "Messages",
    whoToFollow: "Suggestions",
    rentSpace: "Louer un espace vérifié",
    perMonth: "/mois",
    searchPlaceholder: "Rechercher membres, boutiques...",
    postPlaceholder: "Partagez une actu ou photo...",
    postAction: "Publier",
  },
  hi: {
    follow: "फ़ॉलो करें",
    following: "फ़ॉलोइंग",
    unfollow: "अनफ़ॉलो",
    saving: "सेव हो रहा…",
    feed: "फ़ीड",
    people: "लोग",
    reels: "रील्स",
    shop: "दुकान",
    groups: "ग्रुप्स",
    chat: "चैट",
    whoToFollow: "किसे फ़ॉलो करें",
    rentSpace: "वेरिफ़ाइड शॉप किराए पर लें",
    perMonth: "/माह",
    searchPlaceholder: "लोग, पोस्ट या दुकान खोजें...",
    postPlaceholder: "अपना अपडेट या फ़ोटो लिखें...",
    postAction: "पोस्ट करें",
  },
};

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
