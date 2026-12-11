"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Heart,
  Landmark,
  Lock,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { formatMoney, type CurrencyCode } from "@/lib/i18n";

/* ------------------------------------------------------------------ */
/* Types + curated catalog (real stock photography + local maker shots) */
/* ------------------------------------------------------------------ */

type CategoryId = "electronics" | "fashion" | "home" | "beauty";

type Product = {
  id: string;
  title: string;
  seller: string;
  priceCents: number;
  oldPriceCents?: number;
  category: CategoryId;
  rating: number;
  reviews: number;
  image: string;
  location: string;
  verified: boolean;
  badge?: string;
};

const IMG = {
  headphonesWhite:
    "https://images.pexels.com/photos/3394650/pexels-photo-3394650.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  earbuds:
    "https://images.pexels.com/photos/41302025/pexels-photo-41302025.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  watch:
    "https://images.pexels.com/photos/12564670/pexels-photo-12564670.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  deskTech:
    "https://images.pexels.com/photos/31696749/pexels-photo-31696749.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  sneakersWhite:
    "https://images.pexels.com/photos/27204251/pexels-photo-27204251.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  sneakersMustard:
    "https://images.pexels.com/photos/27516985/pexels-photo-27516985.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  sneakersBlack:
    "https://images.pexels.com/photos/27503497/pexels-photo-27503497.png?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  sneakersBlue:
    "https://images.pexels.com/photos/27008318/pexels-photo-27008318.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  candlePink:
    "https://images.pexels.com/photos/31469357/pexels-photo-31469357.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  vase:
    "https://images.pexels.com/photos/15028227/pexels-photo-15028227.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  plantFrame:
    "https://images.pexels.com/photos/20541349/pexels-photo-20541349.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  mugCandle:
    "https://images.pexels.com/photos/9940649/pexels-photo-9940649.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  perfume:
    "https://images.pexels.com/photos/31449823/pexels-photo-31449823.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
};

const PRODUCTS: Product[] = [
  { id: "p01", title: "Aurora White Wireless Headphones", seller: "Sound On Studio", priceCents: 12900, category: "electronics", rating: 4.8, reviews: 214, image: IMG.headphonesWhite, location: "Austin, USA", verified: true, badge: "Top Rated" },
  { id: "p02", title: "Pulse Black Wireless Earbuds Pro", seller: "Taiye Audio", priceCents: 7900, oldPriceCents: 9900, category: "electronics", rating: 4.6, reviews: 128, image: IMG.earbuds, location: "Lagos, Nigeria", verified: true, badge: "Deal" },
  { id: "p03", title: "Vertex Smart Watch — Bold Display", seller: "Regeci Gear", priceCents: 15900, oldPriceCents: 19900, category: "electronics", rating: 4.7, reviews: 301, image: IMG.watch, location: "Berlin, Germany", verified: true },
  { id: "p04", title: "Classic 35mm Film Camera", seller: "Elena Film", priceCents: 24900, category: "electronics", rating: 4.9, reviews: 87, image: "/images/post-camera.jpg", location: "Lisbon, Portugal", verified: true, badge: "Maker" },
  { id: "p05", title: "Creator Desk Tech Flat-Lay Bundle", seller: "Miyou Studio", priceCents: 11900, category: "electronics", rating: 4.5, reviews: 64, image: IMG.deskTech, location: "Seoul, Korea", verified: false },

  { id: "p06", title: "Court White Minimal Sneakers", seller: "Lagos Kicks", priceCents: 6400, category: "fashion", rating: 4.7, reviews: 412, image: IMG.sneakersWhite, location: "Lagos, Nigeria", verified: true, badge: "Best Seller" },
  { id: "p07", title: "Mustard Street Sneakers", seller: "Lagos Kicks", priceCents: 5800, category: "fashion", rating: 4.6, reviews: 188, image: IMG.sneakersMustard, location: "Lagos, Nigeria", verified: true },
  { id: "p08", title: "Midnight Leather Sneakers", seller: "Atelier Noir", priceCents: 8200, category: "fashion", rating: 4.8, reviews: 96, image: IMG.sneakersBlack, location: "Paris, France", verified: true, badge: "Premium" },
  { id: "p09", title: "Handcrafted Indigo Denim Chore Jacket", seller: "Marcus Vance", priceCents: 14500, category: "fashion", rating: 4.9, reviews: 53, image: "/images/post-jacket.jpg", location: "Brooklyn, USA", verified: true, badge: "Handmade" },
  { id: "p10", title: "Blue Street Runner Sneakers", seller: "Court Supply", priceCents: 7100, oldPriceCents: 8900, category: "fashion", rating: 4.5, reviews: 77, image: IMG.sneakersBlue, location: "Madrid, Spain", verified: false },

  { id: "p11", title: "Speckled Stoneware Mug Set (2 pc)", seller: "Maya Lin Ceramics", priceCents: 3800, category: "home", rating: 5.0, reviews: 64, image: "/images/post-ceramics.jpg", location: "Portland, USA", verified: true, badge: "Handmade" },
  { id: "p12", title: "Rose Soy Candle & Elegant Gift Box", seller: "Kaleef Home", priceCents: 2800, category: "home", rating: 4.8, reviews: 142, image: IMG.candlePink, location: "London, UK", verified: true },
  { id: "p13", title: "Sculpted Ceramic Statement Vase", seller: "Vural Atelier", priceCents: 4400, category: "home", rating: 4.7, reviews: 89, image: IMG.vase, location: "Istanbul, Türkiye", verified: true, badge: "Artisan" },
  { id: "p14", title: "Cozy Printed Mug & Candle Autumn Set", seller: "Nikolaeva Home", priceCents: 3600, category: "home", rating: 4.6, reviews: 73, image: IMG.mugCandle, location: "Warsaw, Poland", verified: false },
  { id: "p15", title: "Minimal Plant & Frame Cabinet Set", seller: "Komet Decor", priceCents: 5200, category: "home", rating: 4.7, reviews: 58, image: IMG.plantFrame, location: "Amsterdam, NL", verified: true },
  { id: "p16", title: "Morning Pour-Over Coffee Set", seller: "Priya Coffee Co.", priceCents: 4200, category: "home", rating: 4.8, reviews: 119, image: "/images/post-coffee.jpg", location: "Toronto, Canada", verified: true },
  { id: "p17", title: "Creator Shop Display & Pop-Up Bundle", seller: "Finetroubles Spaces", priceCents: 4900, category: "home", rating: 4.6, reviews: 41, image: "/images/post-studio.jpg", location: "Austin, USA", verified: true },

  { id: "p18", title: "Signature Perfume & Lifestyle Gift Set", seller: "Adryan Beauty", priceCents: 6800, oldPriceCents: 8500, category: "beauty", rating: 4.7, reviews: 203, image: IMG.perfume, location: "Bucharest, Romania", verified: true, badge: "Gift" },
];

const CATEGORY_CHIPS: Array<{ id: "all" | CategoryId; label: string }> = [
  { id: "all", label: "All" },
  { id: "electronics", label: "Electronics" },
  { id: "fashion", label: "Fashion" },
  { id: "home", label: "Home & Craft" },
  { id: "beauty", label: "Beauty" },
];

/* ------------------------------------------------------------------ */
/* Small building blocks                                               */
/* ------------------------------------------------------------------ */

function Portal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}

function ProductImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={failed ? "/images/post-studio.jpg" : src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rated ${rating} of 5`}>
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      <span className="text-[11px] font-extrabold text-slate-700 tabular-nums">{rating.toFixed(1)}</span>
    </span>
  );
}

function QtyStepper({ qty, onChange, small = false }: { qty: number; onChange: (q: number) => void; small?: boolean }) {
  const btn = small
    ? "flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition active:scale-90 disabled:opacity-40"
    : "flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition active:scale-90 disabled:opacity-40";
  return (
    <span className="inline-flex items-center gap-1.5">
      <button type="button" aria-label="Decrease quantity" className={btn} onClick={() => onChange(Math.max(1, qty - 1))} disabled={qty <= 1}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-[1.5rem] text-center text-sm font-extrabold text-slate-900 tabular-nums">{qty}</span>
      <button type="button" aria-label="Increase quantity" className={btn} onClick={() => onChange(qty + 1)}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Product card + quick view                                           */
/* ------------------------------------------------------------------ */

function ProductCard({
  product,
  inCart,
  fav,
  onToggleFav,
  onAdd,
  onOpen,
}: {
  product: Product;
  inCart: number;
  fav: boolean;
  onToggleFav: () => void;
  onAdd: () => void;
  onOpen: () => void;
}) {
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgba(37,99,235,0.35)]">
      <div className="relative aspect-square w-full overflow-hidden bg-slate-100">
        <button type="button" onClick={onOpen} className="block h-full w-full cursor-pointer" aria-label={`View ${product.title}`}>
          <ProductImage src={product.image} alt={product.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        </button>
        {product.badge ? (
          <span className="absolute left-2 top-2 rounded-full bg-slate-900/85 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-white backdrop-blur">
            {product.badge}
          </span>
        ) : null}
        {product.oldPriceCents ? (
          <span className="absolute right-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[9.5px] font-extrabold text-white">
            -{Math.round((1 - product.priceCents / product.oldPriceCents) * 100)}%
          </span>
        ) : null}
        <button
          type="button"
          onClick={onToggleFav}
          aria-label="Save to favorites"
          aria-pressed={fav}
          className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-white/92 text-slate-600 shadow-sm backdrop-blur transition active:scale-90"
        >
          <Heart className={`h-4 w-4 ${fav ? "fill-rose-500 text-rose-500" : ""}`} />
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3">
        <div className="mb-1 flex items-center gap-1 text-[10.5px] font-bold text-slate-400">
          {product.verified ? <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" /> : null}
          <span className="truncate">{product.seller}</span>
        </div>
        <button type="button" onClick={onOpen} className="min-w-0 text-left cursor-pointer">
          <h3 className="line-clamp-2 min-h-[2.4em] text-[12.5px] font-bold leading-snug text-slate-900 hover:text-[#2563EB] sm:text-[13px]">
            {product.title}
          </h3>
        </button>
        <div className="mt-1 flex items-center gap-1.5">
          <Stars rating={product.rating} />
          <span className="text-[10px] font-semibold text-slate-400">({product.reviews})</span>
        </div>

        <div className="mt-2 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-extrabold text-slate-900 tabular-nums sm:text-base">
              {formatMoney(product.priceCents, "USD")}
            </p>
            {product.oldPriceCents ? (
              <p className="text-[11px] font-semibold text-slate-400 line-through tabular-nums">{formatMoney(product.oldPriceCents, "USD")}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Add ${product.title} to cart`}
            className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3 text-[11.5px] font-extrabold transition active:scale-95 sm:px-3.5 ${
              inCart > 0 ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
            }`}
          >
            {inCart > 0 ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {inCart > 0 ? inCart : "Add"}
          </button>
        </div>
      </div>
    </article>
  );
}

function ProductQuickModal({ product, onClose, onAdd }: { product: Product; onClose: () => void; onAdd: (qty: number) => void }) {
  const [qty, setQty] = useState(1);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <Portal>
      <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={product.title}>
        <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
        <div className="relative flex max-h-dvh w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
          <div className="relative h-64 w-full shrink-0 bg-slate-100 sm:h-72">
            <ProductImage src={product.image} alt={product.title} className="h-full w-full object-cover" />
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/92 text-slate-700 shadow backdrop-blur transition active:scale-90">
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
              {product.verified ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : null}
              <span>{product.seller}</span>
              <span>·</span>
              <MapPin className="h-3.5 w-3.5" />
              <span>{product.location}</span>
            </div>
            <h2 className="text-lg font-extrabold leading-snug text-slate-900">{product.title}</h2>
            <div className="mt-1.5 flex items-center gap-2">
              <Stars rating={product.rating} />
              <span className="text-[11px] font-semibold text-slate-400">{product.reviews} reviews</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Verified Finetroubles marketplace pick with human-confirmed payment and buyer protection. Ships from {product.location}.
            </p>
          </div>
          <div className="shrink-0 border-t border-slate-200 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{formatMoney(product.priceCents, "USD")}</p>
                {product.oldPriceCents ? <p className="text-xs font-semibold text-slate-400 line-through tabular-nums">{formatMoney(product.oldPriceCents, "USD")}</p> : null}
              </div>
              <QtyStepper qty={qty} onChange={setQty} />
            </div>
            <button
              type="button"
              onClick={() => onAdd(qty)}
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] text-sm font-extrabold text-white transition hover:bg-[#1D4ED8] active:scale-[0.99]"
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              Add {qty} to cart
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/* Verified Marketplace Space rental — correct duration -> total math   */
/* (this is the fixed version of the real app's $32 receipt-label bug)  */
/* ------------------------------------------------------------------ */

const SPACE_MONTH_OPTIONS = [1, 3, 6, 12];

function SpaceRentModal({ open, onClose, onApplied }: { open: boolean; onClose: () => void; onApplied: () => void }) {
  const [months, setMonths] = useState(1);
  const [applied, setApplied] = useState(false);
  useEffect(() => {
    if (!open) return;
    setMonths(1);
    setApplied(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  const totalUsd = 32 * months;

  const apply = () => {
    // Best-effort persistence of the $32/mo Verified Space in this workspace DB.
    fetch("/api/marketplace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "activate" }),
    }).catch(() => {});
    setApplied(true);
    onApplied();
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Own a Marketplace Space">
        <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
        <div className="relative flex max-h-dvh w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#1D4ED8] to-[#0EA5E9] px-5 py-4 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/18">
                <Store className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold">Own a Marketplace Space</h2>
                <p className="text-[11.5px] font-semibold text-white/85">Verified members · $32 / month</p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 transition active:scale-90">
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            {applied ? (
              <div className="flex flex-col items-center py-8 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-emerald-50">
                  <CheckCircle2 className="h-9 w-9 text-emerald-500" />
                </span>
                <h3 className="mt-4 text-lg font-extrabold text-slate-900">Space application received!</h3>
                <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-500">
                  Your <strong>{months}-month</strong> Verified Space total is <strong className="text-slate-900">${totalUsd}.00 USD</strong>. Check Notifications &amp; Messages for your receipt and human-confirmed payment details.
                </p>
                <button type="button" onClick={onClose} className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#2563EB] px-7 text-sm font-extrabold text-white transition hover:bg-[#1D4ED8]">
                  Done
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-slate-600">
                  Open your own verified shop with human-confirmed payments, unlimited listings, and the trusted Verified badge across Finetroubles.
                </p>

                <p className="mt-5 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Space rent duration ($32 / month)</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {SPACE_MONTH_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonths(m)}
                      aria-pressed={months === m}
                      className={`rounded-2xl border px-1 py-2.5 text-center transition active:scale-95 ${
                        months === m ? "border-[#2563EB] bg-blue-50 ring-2 ring-blue-500/25" : "border-slate-200 bg-white hover:border-blue-200"
                      }`}
                    >
                      <span className={`block text-sm font-extrabold tabular-nums ${months === m ? "text-[#2563EB]" : "text-slate-800"}`}>{m} mo</span>
                      <span className="block text-[10.5px] font-bold text-slate-400 tabular-nums">${32 * m}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3.5 text-white">
                  <span className="text-xs font-bold text-slate-300">Total for {months} month{months > 1 ? "s" : ""}</span>
                  <span className="text-2xl font-extrabold tabular-nums">${totalUsd}.00</span>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  Receipt always shows this selected-duration total (the corrected $32 × months calculation).
                </p>

                <ul className="mt-4 space-y-2">
                  {["Verified shop badge on every listing", "Bank transfer, card & human-confirmed receipts", "Sell products, spaces and digital drops"].map((perk) => (
                    <li key={perk} className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-600">
                      <Check className="h-4 w-4 shrink-0 text-emerald-500" /> {perk}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {!applied ? (
            <div className="shrink-0 border-t border-slate-200 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button type="button" onClick={apply} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 text-sm font-extrabold text-white transition hover:bg-emerald-700 active:scale-[0.99]">
                <Lock className="h-4 w-4" /> Apply &amp; Rent Space · ${totalUsd}.00
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/* Cart sheet — the mobile overflow fix                                */
/* Full dvh flex column: only the items/form scroll; header + footer   */
/* stay visible, so the page never grows past the phone screen.        */
/* ------------------------------------------------------------------ */

type CartMap = Record<string, number>;
type CartStep = "cart" | "checkout" | "success";

function CartSheet({
  cart,
  currency,
  onSetQty,
  onRemove,
  onClear,
  onClose,
}: {
  cart: CartMap;
  currency?: CurrencyCode;
  onSetQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<CartStep>("cart");
  const [placing, setPlacing] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [payMethod, setPayMethod] = useState<"card" | "bank" | "cod">("bank");

  useEffect(() => {
    const prevBody = document.body.style.overflow;
    const prevRoot = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevRoot;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => ({ product: PRODUCTS.find((p) => p.id === id), qty }))
        .filter((l): l is { product: Product; qty: number } => Boolean(l.product)),
    [cart]
  );
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = lines.reduce((n, l) => n + l.product.priceCents * l.qty, 0);
  const shipping = subtotal === 0 ? 0 : subtotal >= 10000 ? 0 : 699;
  const total = subtotal + shipping;
  const money = (c: number) => formatMoney(c, currency ?? "USD");

  const placeOrder = () => {
    if (placing) return;
    setPlacing(true);
    window.setTimeout(() => {
      setOrderId(`FT-${Date.now().toString(36).toUpperCase().slice(-6)}`);
      onClear();
      setPlacing(false);
      setStep("success");
    }, 850);
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Your Finetroubles cart">
        <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />

        <aside className="absolute right-0 top-0 flex h-screen w-full max-w-[460px] flex-col bg-[#F6F8FB] shadow-2xl supports-[height:100dvh]:h-dvh" style={{ height: "100dvh" }}>
          {/* Fixed header */}
          <header className="shrink-0 border-b border-slate-200 bg-white px-4 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight text-slate-900">
                  <ShoppingBag className="h-5 w-5 text-[#2563EB]" />
                  {step === "cart" ? `Your Cart (${count})` : step === "checkout" ? "Checkout" : "Order Confirmed"}
                </h2>
                <p className="mt-0.5 truncate text-[11.5px] font-semibold text-slate-400">
                  {step === "cart"
                    ? count > 0
                      ? "Everything you picked so far — scroll to review all items"
                      : "Your picked items will appear here"
                    : step === "checkout"
                      ? "Human-confirmed secure checkout"
                      : "A confirmation was sent to your Messages"}
                </p>
              </div>
              <button type="button" onClick={onClose} aria-label="Close cart" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200 active:scale-90">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </header>

          {/* The ONLY scrolling region: every item/form field is reachable */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5" style={{ WebkitOverflowScrolling: "touch" }}>
            {step === "cart" ? (
              count === 0 ? (
                <div className="flex h-full min-h-[46vh] flex-col items-center justify-center px-6 text-center">
                  <span className="grid h-20 w-20 place-items-center rounded-full bg-blue-50">
                    <ShoppingBag className="h-9 w-9 text-[#2563EB]" />
                  </span>
                  <h3 className="mt-5 text-lg font-extrabold text-slate-900">Your cart is empty</h3>
                  <p className="mt-1.5 max-w-[17rem] text-sm leading-relaxed text-slate-500">
                    Browse the marketplace and tap <strong>Add</strong> on anything you like — your picks stay saved on this device.
                  </p>
                  <button type="button" onClick={onClose} className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2563EB] px-7 text-sm font-extrabold text-white transition hover:bg-[#1D4ED8] active:scale-[0.99]">
                    Start shopping <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <ul className="space-y-3">
                  {lines.map(({ product, qty }) => (
                    <li key={product.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                      <div className="h-[78px] w-[78px] shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        <ProductImage src={product.image} alt={product.title} className="h-full w-full object-cover" />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <p className="min-w-0 line-clamp-2 text-[13px] font-bold leading-snug text-slate-900">{product.title}</p>
                          <button type="button" onClick={() => onRemove(product.id)} aria-label={`Remove ${product.title}`} className="shrink-0 rounded-full p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500 active:scale-90">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-0.5 truncate text-[10.5px] font-bold text-slate-400">{product.seller}</p>
                        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                          <QtyStepper small qty={qty} onChange={(q) => onSetQty(product.id, q)} />
                          <p className="shrink-0 text-sm font-extrabold text-slate-900 tabular-nums">{money(product.priceCents * qty)}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : null}

            {step === "checkout" ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="text-[13px] font-extrabold text-slate-900">Delivery details</h3>
                  <div className="mt-3 space-y-2.5">
                    <input defaultValue="Alex Rivera" aria-label="Full name" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20" placeholder="Full name" />
                    <input defaultValue="19 Uwa street, Austin TX" aria-label="Delivery address" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20" placeholder="Delivery address" />
                    <input defaultValue="+1 555 010 2030" aria-label="Phone" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20" placeholder="Phone" />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="text-[13px] font-extrabold text-slate-900">Payment method</h3>
                  <div className="mt-3 space-y-2">
                    {([
                      { id: "bank", label: "Bank transfer (human-confirmed)", icon: Landmark, hint: "OPAY / SEPA / local bank" },
                      { id: "card", label: "Card at checkout", icon: CreditCard, hint: "Visa · Mastercard" },
                      { id: "cod", label: "Cash on delivery", icon: Banknote, hint: "Pay when it arrives" },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPayMethod(m.id)}
                        aria-pressed={payMethod === m.id}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition active:scale-[0.99] ${payMethod === m.id ? "border-[#2563EB] bg-blue-50 ring-2 ring-blue-500/20" : "border-slate-200 bg-white hover:border-blue-200"}`}
                      >
                        <m.icon className={`h-5 w-5 shrink-0 ${payMethod === m.id ? "text-[#2563EB]" : "text-slate-400"}`} />
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[13px] font-extrabold ${payMethod === m.id ? "text-[#1D4ED8]" : "text-slate-800"}`}>{m.label}</span>
                          <span className="block truncate text-[11px] font-semibold text-slate-400">{m.hint}</span>
                        </span>
                        <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${payMethod === m.id ? "border-[#2563EB] bg-[#2563EB]" : "border-slate-300"}`}>
                          {payMethod === m.id ? <Check className="h-3 w-3 text-white" /> : null}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold leading-relaxed text-amber-700">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    This is a demo marketplace checkout — no real charge is made. In the live app, payments are confirmed by our team with your receipt.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="mb-2 text-[13px] font-extrabold text-slate-900">Order summary</h3>
                  {lines.map(({ product, qty }) => (
                    <div key={product.id} className="flex items-center justify-between gap-2 py-1 text-[12.5px]">
                      <span className="min-w-0 truncate font-semibold text-slate-600">{qty} × {product.title}</span>
                      <span className="shrink-0 font-extrabold text-slate-900 tabular-nums">{money(product.priceCents * qty)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {step === "success" ? (
              <div className="flex min-h-[52vh] flex-col items-center justify-center px-6 py-8 text-center">
                <span className="grid h-20 w-20 place-items-center rounded-full bg-emerald-50">
                  <CheckCircle2 className="h-11 w-11 text-emerald-500" />
                </span>
                <h3 className="mt-5 text-xl font-extrabold text-slate-900">Thank you — order placed!</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Order <span className="font-extrabold text-slate-900">#{orderId}</span> is confirmed in this demo. Your picked items have been cleared from the cart.
                </p>
                <button type="button" onClick={onClose} className="mt-7 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#2563EB] px-8 text-sm font-extrabold text-white transition hover:bg-[#1D4ED8] active:scale-[0.99]">
                  Continue shopping <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>

          {/* Fixed footer with totals + primary action (always reachable) */}
          {step === "cart" && count > 0 ? (
            <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pt-3 shadow-[0_-10px_28px_-18px_rgba(15,23,42,0.35)] pb-[max(0.85rem,env(safe-area-inset-bottom))]">
              <div className="space-y-1.5 text-[12.5px]">
                <div className="flex items-center justify-between font-semibold text-slate-500">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{money(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> Shipping</span>
                  <span className="tabular-nums">{shipping === 0 ? "FREE" : money(shipping)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-1.5 text-[15px] font-extrabold text-slate-900">
                  <span>Total</span>
                  <span className="tabular-nums">{money(total)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep("checkout")}
                className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] text-sm font-extrabold text-white transition hover:bg-[#1D4ED8] active:scale-[0.99]"
              >
                <Lock className="h-4 w-4" />
                Proceed to Checkout · {money(total)}
              </button>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-[10.5px] font-bold text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Buyer protection · Human-confirmed payments
              </p>
            </footer>
          ) : null}

          {step === "checkout" ? (
            <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={placeOrder}
                disabled={placing}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 text-sm font-extrabold text-white transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60"
              >
                {placing ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Placing order…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4.5 w-4.5" /> Place Order · {money(total)}
                  </>
                )}
              </button>
              <button type="button" onClick={() => setStep("cart")} className="mt-2 inline-flex h-9 w-full items-center justify-center text-xs font-extrabold text-slate-500 transition hover:text-slate-800">
                Back to cart
              </button>
            </footer>
          ) : null}
        </aside>
      </div>
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/* Main Marketplace experience                                         */
/* ------------------------------------------------------------------ */

export function MarketplaceExperience({ currency }: { currency?: CurrencyCode }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | CategoryId>("all");
  const [cart, setCart] = useState<CartMap>({});
  const [favs, setFavs] = useState<Record<string, boolean>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [quick, setQuick] = useState<Product | null>(null);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore saved picks ("what I have picked so far") on this device.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("ft_market_cart_v2");
      if (raw) setCart(JSON.parse(raw) as CartMap);
    } catch {
      /* ignore malformed storage */
    }
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem("ft_market_cart_v2", JSON.stringify(cart));
    } catch {
      /* storage may be unavailable */
    }
  }, [cart]);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1700);
  };

  const addToCart = (id: string, qty = 1) => {
    setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + qty }));
    const p = PRODUCTS.find((x) => x.id === id);
    showToast(p ? `Added “${p.title.slice(0, 26)}${p.title.length > 26 ? "…" : ""}” to cart` : "Added to cart");
  };
  const setQty = (id: string, q: number) => setCart((c) => ({ ...c, [id]: q }));
  const remove = (id: string) =>
    setCart((c) => {
      const next = { ...c };
      delete next[id];
      return next;
    });
  const clearCart = () => setCart({});

  const count = useMemo(() => Object.values(cart).reduce((n, q) => n + q, 0), [cart]);

  const visible = useMemo(
    () =>
      PRODUCTS.filter((p) => {
        if (category !== "all" && p.category !== category) return false;
        const q = query.trim().toLowerCase();
        if (q && !`${p.title} ${p.seller} ${p.category} ${p.location}`.toLowerCase().includes(q)) return false;
        return true;
      }),
    [category, query]
  );

  return (
    <div className="w-full max-w-full overflow-x-clip">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1746C4] via-[#2563EB] to-[#0EA5E9] p-5 text-white shadow-[0_18px_40px_-22px_rgba(37,99,235,0.7)] sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/12 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 h-52 w-52 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-2.5 py-1 text-[10.5px] font-extrabold backdrop-blur">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> Verified Marketplace
            </span>
            <button
              type="button"
              onClick={() => setSpaceOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-2.5 py-1 text-[10.5px] font-extrabold text-white transition hover:bg-emerald-600 active:scale-95"
            >
              <Store className="h-3.5 w-3.5" /> Own a Space · $32/mo
            </button>
          </div>

          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[26px] font-extrabold leading-[1.08] tracking-tight sm:text-3xl">Finetroubles Marketplace</h1>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/85 sm:text-sm">
                Verified shops and human-confirmed deals. Pick your favorites — your cart opens as a neat full-height sheet on mobile, so every item and the checkout stay on screen.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart with ${count} items`}
              className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/16 text-white backdrop-blur transition hover:bg-white/24 active:scale-95"
            >
              <ShoppingBag className="h-5.5 w-5.5" />
              {count > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-[#1D4ED8] tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>
          </div>

          <div className="mt-4 flex h-12 items-center gap-2 rounded-full bg-white px-4 shadow-lg">
            <Search className="h-4.5 w-4.5 shrink-0 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, makers, categories…"
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-400"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 active:scale-90">
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold text-white/85">
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> 18 curated picks</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Buyer protection</span>
            <span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4 text-emerald-300" /> USD · conversion at checkout</span>
          </div>
        </div>
      </section>

      {/* Category chips */}
      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 py-1">
        {CATEGORY_CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            aria-pressed={category === c.id}
            className={`shrink-0 rounded-full px-4 py-2 text-[12.5px] font-extrabold transition active:scale-95 ${
              category === c.id ? "bg-[#2563EB] text-white shadow-[0_8px_18px_-8px_rgba(37,99,235,0.8)]" : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-[#2563EB]"
            }`}
          >
            {c.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSpaceOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-[12.5px] font-extrabold text-white transition hover:bg-emerald-700 active:scale-95"
        >
          <Store className="h-4 w-4" /> Rent a Space · $32
        </button>
      </div>

      {/* Trust strip */}
      <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200/90 bg-white p-3">
        {[
          { icon: ShieldCheck, color: "text-emerald-500", label: "Verified sellers" },
          { icon: Truck, color: "text-[#2563EB]", label: "Fast delivery" },
          { icon: Lock, color: "text-amber-500", label: "Human-confirmed pay" },
        ].map((t) => (
          <div key={t.label} className="flex flex-col items-center gap-1 text-center">
            <t.icon className={`h-5 w-5 ${t.color}`} />
            <span className="text-[10.5px] font-extrabold leading-tight text-slate-600 sm:text-[11px]">{t.label}</span>
          </div>
        ))}
      </div>

      {/* Product grid */}
      <div className="mt-4 flex items-center justify-between">
        <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
          {category === "all" ? "Explore the Marketplace" : CATEGORY_CHIPS.find((c) => c.id === category)?.label}
        </h2>
        <span className="text-[11.5px] font-bold text-slate-400 tabular-nums">{visible.length} items</span>
      </div>

      {visible.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Search className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-700">No products match “{query}”.</p>
          <button type="button" onClick={() => { setQuery(""); setCategory("all"); }} className="mt-4 inline-flex h-10 items-center rounded-full bg-[#2563EB] px-6 text-xs font-extrabold text-white">
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {visible.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              inCart={cart[p.id] ?? 0}
              fav={Boolean(favs[p.id])}
              onToggleFav={() => setFavs((f) => ({ ...f, [p.id]: !f[p.id] }))}
              onAdd={() => addToCart(p.id, 1)}
              onOpen={() => setQuick(p)}
            />
          ))}
        </div>
      )}

      {/* Verified Space promo band */}
      <section className="mt-6 flex flex-col items-start justify-between gap-4 overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-r from-emerald-600 to-teal-500 p-5 text-white sm:flex-row sm:items-center sm:p-7">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-2.5 py-1 text-[10.5px] font-extrabold">
            <Store className="h-3.5 w-3.5" /> Verified Member Spaces
          </p>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">Sell in your own Finetroubles Space</h2>
          <p className="mt-1.5 max-w-lg text-[13px] leading-relaxed text-white/90">
            Rent a verified shop for <strong>$32 / month</strong>. Choose 1, 3, 6 or 12 months — your receipt always shows the correct duration total (12 months = $384.00).
          </p>
        </div>
        <button type="button" onClick={() => setSpaceOpen(true)} className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-6 text-sm font-extrabold text-emerald-700 shadow-lg transition hover:bg-emerald-50 active:scale-[0.98]">
          Open my Space <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <p className="mt-5 text-center text-[11px] font-semibold text-slate-400">
        Finetroubles Marketplace · rebuilt version · secure demo checkout — no real charge
      </p>

      {/* Floating cart button (thumb reachable on mobile above bottom nav) */}
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        aria-label={`Open cart, ${count} item${count === 1 ? "" : "s"}`}
        className="fixed bottom-[4.75rem] right-4 z-40 inline-flex h-14 items-center gap-2.5 rounded-full bg-slate-900 pl-4 pr-5 text-sm font-extrabold text-white shadow-[0_18px_40px_-12px_rgba(15,23,42,0.7)] transition hover:bg-slate-800 active:scale-95 md:bottom-7 md:right-7"
      >
        <span className="relative grid place-items-center">
          <ShoppingBag className="h-5.5 w-5.5" />
          {count > 0 ? (
            <span className="absolute -right-2 -top-2 grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-slate-900 tabular-nums">
              {count}
            </span>
          ) : null}
        </span>
        Cart
      </button>

      {/* Toast */}
      {toast ? (
        <div role="status" className="fixed bottom-[8.75rem] left-1/2 z-[95] w-[min(92vw,26rem)] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2.5 text-center text-[11.5px] font-bold text-white shadow-2xl md:bottom-9">
          <span className="inline-flex items-center justify-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="truncate">{toast}</span>
          </span>
        </div>
      ) : null}

      {/* Overlays */}
      {quick ? <ProductQuickModal product={quick} onClose={() => setQuick(null)} onAdd={(q) => { addToCart(quick.id, q); setQuick(null); setCartOpen(true); }} /> : null}
      <SpaceRentModal open={spaceOpen} onClose={() => setSpaceOpen(false)} onApplied={() => showToast("Verified Space application started")} />
      {cartOpen ? (
        <CartSheet cart={cart} currency={currency} onSetQty={setQty} onRemove={remove} onClear={clearCart} onClose={() => setCartOpen(false)} />
      ) : null}
    </div>
  );
}

export default MarketplaceExperience;
