"use client";

/**
 * Branded share sheet — share a product, a store or a post to:
 *  • the member's Newsfeed
 *  • the member's Wall
 *  • outside the app (WhatsApp,  X, Telegram, Copy link)
 *
 * Every external share points at the public Finetroubles page for that item,
 * carrying the item photo and the Finetroubles logo + web address, so anyone
 * who clicks knows exactly where it came from. Visitors can view but must
 * register before they can buy, react, comment or message.
 */

import { useState } from "react";
import { Check, Copy, Globe, Link2, MessageCircle, Send, Share2, Store, Users } from "lucide-react";
import { notify } from "@/components/ui";
import { api } from "@/lib/api";

export type ShareTarget = {
  kind: "product" | "store" | "post";
  id: number | string;
  title: string;
  /** Absolute or relative image URL shown with the share */
  imageUrl?: string;
  price?: number;
  currency?: string;
  /** Owner/seller name (used in the share text) */
  authorName?: string;
};

const APP_URL = "https://finetroubles.vercel.app";
const APP_NAME = "Finetroubles";

function publicUrlFor(t: ShareTarget): string {
  const base = typeof window !== "undefined" ? window.location.origin : APP_URL;
  if (t.kind === "product") return `${base}/ProductDetail?id=${t.id}`;
  if (t.kind === "store") return `${base}/MarketplaceSpace?id=${t.id}`;
  return `${base}/PostDetail?id=${t.id}`;
}

function shareText(t: ShareTarget): string {
  const price = t.price ? ` — ${t.currency || "USD"} ${t.price}` : "";
  const what =
    t.kind === "product" ? `${t.title}${price}` : t.kind === "store" ? `${t.title} (store)` : t.title;
  const who = t.authorName ? ` by ${t.authorName}` : "";
  return `${what}${who} on ${APP_NAME}`;
}

function iconFor(key: string) {
  if (key === "newsfeed") return <Users className="h-4 w-4" />;
  if (key === "wall") return <MessageCircle className="h-4 w-4" />;
  if (key === "whatsapp") return <MessageCircle className="h-4 w-4" />;
  if (key === "facebook") return <Globe className="h-4 w-4" />;
  if (key === "telegram") return <Send className="h-4 w-4" />;
  return <Share2 className="h-4 w-4" />;
}

export default function ShareSheet({
  target,
  onClose,
}: {
  target: ShareTarget;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const url = publicUrlFor(target);
  const text = shareText(target);
  const full = `${text}\n${url}\n${APP_NAME} · ${APP_URL}`;

  const inApp = async (key: "newsfeed" | "wall") => {
    setBusy(key);
    try {
      const body =
        key === "newsfeed"
          ? {
              content: `${text} 🛍️\n\nGet it here: ${url}\n\nShared from ${APP_NAME} — ${APP_URL}`,
              media_urls: target.imageUrl ? [target.imageUrl] : [],
              media_type: target.imageUrl ? "image" : "none",
              tags: ["marketplace", "forsale"],
            }
          : {
              wall_owner_id: undefined, // API defaults to the signed-in member's wall when omitted
              content: `${text} 🛍️\n\n${url}\n— shared from ${APP_NAME} (${APP_URL})`,
              media_urls: target.imageUrl ? [target.imageUrl] : [],
            };
      const endpoint = key === "newsfeed" ? "/api/feed?action=create" : "/api/social?action=wall";
      await api(endpoint, { method: "POST", body: JSON.stringify(body) });
      setDone((d) => [...d, key]);
      notify.success(key === "newsfeed" ? "Shared to your Newsfeed ✓" : "Shared to your Wall ✓");
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const external = (key: "whatsapp" | "facebook" | "telegram" | "x" | "copy") => {
    const enc = encodeURIComponent;
    const links: Record<string, string> = {
      whatsapp: `https://wa.me/?text=${enc(full)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}&quote=${enc(text)}`,
      telegram: `https://t.me/share/url?url=${enc(url)}&text=${enc(text + " — " + APP_NAME)}`,
      x: `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(text + " 🛍️ #" + APP_NAME)}`,
    };
    if (key === "copy") {
      navigator.clipboard
        ?.writeText(`${text}\n${url}\n${APP_NAME} · ${APP_URL}`)
        .then(() => notify.success("Link copied — it carries the " + APP_NAME + " logo & address"))
        .catch(() => notify.error("Could not copy"));
      setDone((d) => [...d, "copy"]);
      return;
    }
    if (links[key]) {
      window.open(links[key], "_blank", "noopener,noreferrer,width=680,height=560");
      setDone((d) => [...d, key]);
    }
  };

  const nativeShare = async () => {
    if (typeof navigator !== "undefined" && (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }).share) {
      try {
        await (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }).share?.({
          title: APP_NAME,
          text,
          url,
        });
        setDone((d) => [...d, "native"]);
        return;
      } catch {
        /* user cancelled — fall through to the sheet */
      }
    }
    external("copy");
  };

  const Option = ({ k, label }: { k: string; label: string }) => {
    const isInApp = k === "newsfeed" || k === "wall";
    const isDone = done.includes(k);
    const loading = busy === k;
    return (
      <button
        type="button"
        onClick={() => (isInApp ? void inApp(k as "newsfeed" | "wall") : external(k as "whatsapp" | "facebook" | "telegram" | "x" | "copy"))}
        disabled={loading || isDone}
        className={
          "flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border px-2 py-2.5 transition active:scale-95 " +
          (isDone
            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10"
            : "border-slate-200 bg-white text-slate-700 hover:border-[var(--ft-brand)] hover:text-[var(--ft-brand)] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200")
        }
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--ft-tint)] text-[var(--ft-brand)]">
          {isDone ? <Check className="h-4 w-4" /> : iconFor(k)}
        </span>
        <span className="text-[10px] font-extrabold leading-tight">{loading ? "…" : label}</span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[96] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Share">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-dvh w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        {/* Branded header — always shows logo + web address */}
        <div className="shrink-0 bg-gradient-to-r from-[#13294b] to-sky-500 px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-display text-[17px] font-black tracking-tight">
                <Share2 className="h-4 w-4" /> {APP_NAME}
              </p>
              <p className="text-[10.5px] font-semibold text-white/75">{APP_URL.replace("https://", "")}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white/15 active:scale-90">
              ✕
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {/* Preview card of what gets shared */}
          <div className="mb-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
            {target.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={target.imageUrl} alt="" className="h-32 w-full object-cover" />
            ) : (
              <div className="grid h-24 w-full place-items-center bg-slate-100 text-slate-400 dark:bg-slate-800">
                <Store className="h-8 w-8" />
              </div>
            )}
            <div className="p-3">
              <p className="line-clamp-1 text-[13px] font-extrabold text-slate-900 dark:text-white">{target.title}</p>
              <p className="mt-0.5 line-clamp-1 text-[11px] font-semibold text-slate-400">{text}</p>
              <p className="mt-1.5 flex items-center gap-1 text-[10.5px] font-bold text-sky-600">
                <Link2 className="h-3 w-3" /> {url.replace(/^https?:\/\//, "")}
              </p>
            </div>
          </div>

          {/* In-app destinations */}
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Inside Finetroubles</p>
          <div className="mb-4 grid grid-cols-4 gap-2">
            <Option k="newsfeed" label="Newsfeed" />
            <Option k="wall" label="My Wall" />
          </div>

          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">Outside the app</p>
          <div className="grid grid-cols-4 gap-2">
            <Option k="whatsapp" label="WhatsApp" />
            <Option k="facebook" label="Facebook" />
            <Option k="x" label="X" />
            <Option k="telegram" label="Telegram" />
          </div>

          <button
            type="button"
            onClick={() => void nativeShare()}
            className="mt-4 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--ft-brand)] text-[13px] font-extrabold text-white transition hover:brightness-110 active:scale-[0.99]"
          >
            <Share2 className="h-4 w-4" /> More options / device share
          </button>
          <button
            type="button"
            onClick={() => external("copy")}
            className="mt-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-slate-200 text-[12px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 dark:border-slate-700 dark:text-slate-300"
          >
            <Copy className="h-4 w-4" /> Copy link
          </button>

          <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-[10.5px] leading-relaxed text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            Visitors who open this link can view the {target.kind}, but they must register before they can buy, react,
            comment or message — Finetroubles guides them to sign up automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
