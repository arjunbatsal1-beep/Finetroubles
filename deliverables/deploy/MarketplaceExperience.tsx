"use client";

/**
 * Finetroubles Marketplace — rebuilt experience (published into the main app).
 *
 * Same bright, mobile-first design, now fully wired to the app's real backend:
 *  • Real listings from /api/market?action=list (verified sellers, real prices)
 *  • Real cart: /api/market?action=cart / cart_add / cart_remove / cart_clear
 *  • Real Marketplace Spaces strip + "My Space" status from /api/spaces
 *  • Space rental posts to /api/spaces?action=apply (Admin gets notified)
 *  • Payments render through PaymentAccordion (tap to open details + slip upload)
 *  • The mobile cart stays a full-height sheet: items scroll, total + checkout
 *    are always visible, so the page never grows past the screen.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { api, fmtMoney, fmtCoins } from "@/lib/api";
import { Badge, Button, EmptyState, ErrorState, Field, Input, notify, SectionLabel, Select, SkeletonList, Textarea } from "@/components/ui";
import { useMe } from "@/lib/hooks";
import { buildReceiptHtml, downloadReceiptFile, type CurrencyCode } from "@/lib/currency";
import PaymentAccordion, { type PaymentMethod } from "@/components/payments/PaymentAccordion";

/* ------------------------------------------------------------------ types */

type Item = {
  id: number;
  sellerId: number;
  sellerName: string;
  sellerAvatar: string;
  sellerVerified: boolean;
  title: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  images: string[];
  location: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
};

type SpaceSummary = {
  id: number;
  ownerId: number;
  spaceName: string;
  fullName: string;
  shopAddress: string;
  passportPhotoUrl: string;
  status: string;
  rentMonths: number;
  amountUsd: number;
  amountDisplay?: string;
  expiryDate: string | null;
  followerCount: number;
  followerIds?: number[];
};

type CartRow = {
  id: number;
  itemId: number;
  title: string;
  price: number;
  currency: string;
  imageUrl: string;
  sellerName: string;
  quantity: number;
};

const CATEGORIES = [
  { key: "all", label: "All" },
  { key: "electronics", label: "Electronics" },
  { key: "fashion", label: "Fashion" },
  { key: "vehicles", label: "Vehicles" },
  { key: "property", label: "Property" },
  { key: "services", label: "Services" },
  { key: "others", label: "Others" },
];

/* ------------------------------------------------------------ small parts */

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={"Rated " + rating + " of 5"}>
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">{rating.toFixed(1)}</span>
    </span>
  );
}

function Pic({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <img src={bad ? "/images/still-market.jpg" : src} alt={alt} loading="lazy" onError={() => setBad(true)} className={className} />
  );
}

function Qty({ value, onChange, small }: { value: number; onChange: (n: number) => void; small?: boolean }) {
  const cls = small
    ? "flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition active:scale-90 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800"
    : "flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition active:scale-90 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800";
  return (
    <span className="inline-flex items-center gap-1.5">
      <button type="button" aria-label="Decrease" className={cls} onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-6 text-center text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">{value}</span>
      <button type="button" aria-label="Increase" className={cls} onClick={() => onChange(value + 1)}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

/* ------------------------------------------------------------- item card */

function ItemCard({
  item,
  onOpen,
  onAdd,
  busy,
}: {
  item: Item;
  onOpen: () => void;
  onAdd: () => void;
  busy?: boolean;
}) {
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(19,41,75,0.45)] dark:border-slate-700 dark:bg-slate-800">
      <div className="relative aspect-square w-full overflow-hidden bg-slate-100 dark:bg-slate-700">
        <button type="button" onClick={onOpen} className="block h-full w-full cursor-pointer" aria-label={"View " + item.title}>
          <Pic src={item.images?.[0] || "/images/still-market.jpg"} alt={item.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        </button>
        {item.sellerVerified ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[9.5px] font-extrabold text-sky-600 shadow-xs backdrop-blur">
            <BadgeCheck className="h-3 w-3" /> Verified
          </span>
        ) : null}
        {item.paymentStatus === "sold" ? (
          <span className="absolute right-2 top-2 rounded-full bg-slate-900/85 px-2 py-0.5 text-[9.5px] font-extrabold text-white">SOLD</span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-2.5">
        <button type="button" onClick={onOpen} className="min-w-0 cursor-pointer text-left">
          <h3 className="line-clamp-2 min-h-10 text-[12.5px] font-bold leading-snug text-slate-900 hover:text-[var(--ft-brand)] dark:text-white">{item.title}</h3>
        </button>
        <div className="mt-1 flex items-center gap-1.5">
          <Stars rating={4.7} />
          <span className="truncate text-[10px] font-semibold text-slate-400">· {item.sellerName}</span>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <p className="font-display text-[16px] font-black tracking-tight text-slate-900 tabular-nums dark:text-white">{fmtMoney(item.price, item.currency)}</p>
          <button
            type="button"
            onClick={onAdd}
            disabled={busy}
            aria-label={"Add " + item.title + " to cart"}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--ft-brand)] px-3 text-[11.5px] font-extrabold text-[var(--ft-brand-text,#fff)] transition hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add
          </button>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------ quick view */

function QuickView({ item, onClose, onAdd }: { item: Item; onClose: () => void; onAdd: (qty: number) => void }) {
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
    <div className="fixed inset-0 z-[86] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={item.title}>
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-dvh w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        <div className="relative h-56 w-full shrink-0 bg-slate-100 sm:h-64 dark:bg-slate-700">
          <Pic src={item.images?.[0] || "/images/still-market.jpg"} alt={item.title} className="h-full w-full object-cover" />
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/92 text-slate-700 shadow backdrop-blur active:scale-90 dark:bg-slate-800 dark:text-white">
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
            {item.sellerVerified ? <BadgeCheck className="h-4 w-4 text-emerald-500" /> : null}
            <span>{item.sellerName}</span>
            {item.location ? (
              <>
                <span>·</span>
                <MapPin className="h-3.5 w-3.5" />
                <span>{item.location}</span>
              </>
            ) : null}
          </div>
          <h2 className="mt-1 text-lg font-extrabold leading-snug text-slate-900 dark:text-white">{item.title}</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{item.description || "No description provided."}</p>
          <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-[11.5px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
            <p className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Human-confirmed payment — you upload a receipt, the seller confirms by hand.</p>
          </div>
          <Link href={"/ProductDetail?id=" + item.id} className="mt-3 inline-flex items-center gap-1 text-[12px] font-extrabold text-[var(--ft-brand)]">
            Open full product page <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="shrink-0 border-t border-slate-200 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-slate-700">
          <div className="flex items-center justify-between gap-3">
            <p className="text-2xl font-black text-slate-900 tabular-nums dark:text-white">{fmtMoney(item.price, item.currency)}</p>
            <Qty value={qty} onChange={setQty} />
          </div>
          <button
            type="button"
            onClick={() => onAdd(qty)}
            className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--ft-brand)] text-sm font-extrabold text-[var(--ft-brand-text,#fff)] transition hover:brightness-110 active:scale-[0.99]"
          >
            <ShoppingBag className="h-4.5 w-4.5" /> Add {qty > 1 ? qty + " " : ""}to cart
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- space rental */

const MONTH_OPTIONS = [1, 3, 6, 12];

function SpaceModal({
  open,
  onClose,
  me,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  me: { fullName: string; email: string; isVerified: boolean } | null | undefined;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    space_name: "", full_name: "", home_address: "", shop_address: "", phone: "", email: "",
    date_of_birth: "", country: "", nationality: "", passport_photo_url: "", valid_id_url: "",
    rent_months: 1, payment_method: "bank_transfer", receipt_url: "",
  });
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [converted, setConverted] = useState("$32.00");
  const [busy, setBusy] = useState(false);

  const payments = useQuery({
    queryKey: ["payments", "marketplace"],
    queryFn: () => api<{ methods: PaymentMethod[] }>("/api/payments?section=marketplace"),
    enabled: open,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!open || !me) return;
    setForm((f) => ({ ...f, full_name: f.full_name || me.fullName, email: f.email || me.email }));
  }, [open, me]);

  const months = Math.max(1, Number(form.rent_months) || 1);
  const totalUsd = months * 32;
  const totalLabel = "$" + totalUsd + ".00";

  if (!open) return null;

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/spaces?action=apply", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          payment_currency: currency,
          amount_usd: totalUsd,
          amount_display: converted || totalLabel,
        }),
      });
      notify.success("Space application submitted! Check your Notifications & Messages for your receipt.");
      await qc.invalidateQueries({ queryKey: ["my-space"] });
      await qc.invalidateQueries({ queryKey: ["spaces-list"] });
      onDone();
      onClose();
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Register your Marketplace Space">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-dvh w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[var(--ft-brand)] to-sky-500 px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/18"><Store className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h2 className="truncate text-[15.5px] font-extrabold">Register Your Marketplace Space</h2>
              <p className="text-[11.5px] font-semibold text-white/85">$32 / month · rent starts when Admin approves</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white/15 active:scale-90">
            <X className="h-4.5 w-4.5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {!me ? (
            <div className="space-y-3 py-6 text-center">
              <p className="text-[13px] text-slate-600 dark:text-slate-300">Sign in with your verified account to register a Marketplace Space.</p>
              <Link href="/login"><Button>Sign in</Button></Link>
            </div>
          ) : !me.isVerified ? (
            <div className="space-y-4 py-6 text-center">
              <BadgeCheck className="mx-auto h-12 w-12 text-sky-500" />
              <h3 className="font-display text-[19px] font-bold text-slate-900 dark:text-white">Verification badge required</h3>
              <p className="mx-auto max-w-md text-[13px] text-slate-600 dark:text-slate-300">
                Only verified members with the blue badge can own a Marketplace Space.
              </p>
              <Link href="/Verification"><Button>Apply for Verification Badge</Button></Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Shop / Space name"><Input value={form.space_name} onChange={(e) => setForm({ ...form, space_name: e.target.value })} placeholder="e.g. Amaka Studio Shop" /></Field>
                <Field label="Full names"><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
                <Field label="Home address"><Input value={form.home_address} onChange={(e) => setForm({ ...form, home_address: e.target.value })} placeholder="Residential address" /></Field>
                <Field label="Real shop address"><Input value={form.shop_address} onChange={(e) => setForm({ ...form, shop_address: e.target.value })} placeholder="Shop / office address" /></Field>
                <Field label="Phone number"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 / +234 …" /></Field>
                <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                <Field label="Date of birth"><Input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} /></Field>
                <Field label="Country"><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
                <Field label="Nationality"><Input value={form.nationality} onChange={(e) => setForm({ ...form, nationality: e.target.value })} /></Field>
                <Field label="Space rent duration ($32/month)">
                  <Select value={form.rent_months} onChange={(e) => setForm({ ...form, rent_months: Number(e.target.value) })}>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m} Month{m > 1 ? "s" : ""} — ${32 * m} USD</option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Passport photograph">
                  <Input value={form.passport_photo_url} onChange={(e) => setForm({ ...form, passport_photo_url: e.target.value })} placeholder="Upload or paste photo URL" />
                </Field>
                <Field label="Valid ID (passport / national ID)">
                  <Input value={form.valid_id_url} onChange={(e) => setForm({ ...form, valid_id_url: e.target.value })} placeholder="Upload or paste ID URL" />
                </Field>
              </div>

              <div className="rounded-2xl bg-slate-900 px-4 py-3.5 text-white">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Total for {months} month{months > 1 ? "s" : ""}</span>
                  <span className="text-2xl font-black tabular-nums">{totalLabel}</span>
                </div>
                <p className="mt-1 text-[10.5px] font-semibold text-slate-400">Receipt always records this exact duration total ({converted || totalLabel} equivalent).</p>
              </div>

              <div>
                <SectionLabel>Payment options — tap one to open details</SectionLabel>
                <div className="mt-2">
                  <PaymentAccordion
                    methods={payments.data?.methods || []}
                    amountLabel={totalLabel}
                    slipUrl={form.receipt_url}
                    onSlipChange={(url) => setForm((f) => ({ ...f, receipt_url: url }))}
                  />
                </div>
              </div>

              <Field label="Payment method used">
                <Select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card_payment_link">Card Payment Link</option>
                  <option value="paypal">PayPal</option>
                  <option value="crypto">Crypto</option>
                  <option value="gift_card">Gift Card</option>
                </Select>
              </Field>
            </div>
          )}
        </div>

        {me && me.isVerified ? (
          <div className="shrink-0 border-t border-slate-200 px-5 py-3.5 pb-[max(0.9rem,env(safe-area-inset-bottom))] dark:border-slate-700">
            <Button className="w-full" size="lg" loading={busy} onClick={submit}>
              <Lock className="h-4 w-4" /> Submit Space Application ({totalLabel})
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- cart sheet */

function CartSheet({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const { data: meData } = useMe();
  const me = meData?.user;
  const [step, setStep] = useState<"cart" | "checkout" | "success">("cart");
  const [receipt, setReceipt] = useState("");
  const [busy, setBusy] = useState(false);
  const [orderId, setOrderId] = useState("");

  const cart = useQuery({
    queryKey: ["cart"],
    queryFn: () => api<{ cart: CartRow[]; total: number }>("/api/market?action=cart"),
    staleTime: 10_000,
  });
  const payments = useQuery({
    queryKey: ["payments", "marketplace"],
    queryFn: () => api<{ methods: PaymentMethod[] }>("/api/payments?section=marketplace"),
    enabled: step === "checkout",
    staleTime: 60_000,
  });

  const rows = cart.data?.cart || [];
  const total = rows.reduce((s, r) => s + r.price * r.quantity, 0);
  const totalLabel = fmtMoney(total, rows[0]?.currency || "USD");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const remove = async (id: number) => {
    await api("/api/market?action=cart_remove", { method: "POST", body: JSON.stringify({ id }) });
    await qc.invalidateQueries({ queryKey: ["cart"] });
  };

  const submitPayment = async () => {
    if (busy) return;
    setBusy(true);
    try {
      for (const row of rows) {
        await api("/api/market?action=payment_status", {
          method: "POST",
          body: JSON.stringify({ id: row.itemId, status: "awaiting_confirmation", receipt_url: receipt, buyer_id: me?.id, buyer_name: me?.fullName }),
        });
      }
      await api("/api/market?action=cart_clear", { method: "POST", body: "{}" });
      setOrderId("FT-" + Date.now().toString(36).toUpperCase().slice(-6));
      await qc.invalidateQueries({ queryKey: ["cart"] });
      setStep("success");
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[92]" role="dialog" aria-modal="true" aria-label="Your Finetroubles cart">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-dvh w-full max-w-[460px] flex-col bg-[#F6F8FB] shadow-2xl dark:bg-slate-900">
        <header className="shrink-0 border-b border-slate-200 bg-white px-4 pb-3 pt-[max(0.9rem,env(safe-area-inset-top))] dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                <ShoppingBag className="h-5 w-5 text-[var(--ft-brand)]" />
                {step === "cart" ? "Your Cart (" + rows.length + ")" : step === "checkout" ? "Checkout" : "Order Confirmed"}
              </h2>
              <p className="mt-0.5 truncate text-[11.5px] font-semibold text-slate-400">
                {step === "cart" ? "Everything you picked — scroll to review all items" : step === "checkout" ? "Human-confirmed secure checkout" : "A confirmation is in your Messages"}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close cart" className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-600 active:scale-90 dark:bg-slate-800 dark:text-slate-300">
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5" style={{ WebkitOverflowScrolling: "touch" }}>
          {step === "cart" ? (
            cart.isLoading ? (
              <SkeletonList rows={3} />
            ) : rows.length === 0 ? (
              <div className="flex h-full min-h-[46vh] flex-col items-center justify-center px-6 text-center">
                <span className="grid h-20 w-20 place-items-center rounded-full bg-sky-50 dark:bg-sky-500/10"><ShoppingBag className="h-9 w-9 text-[var(--ft-brand)]" /></span>
                <h3 className="mt-5 text-lg font-extrabold text-slate-900 dark:text-white">Your cart is empty</h3>
                <p className="mt-1.5 max-w-72 text-sm text-slate-500 dark:text-slate-300">Browse the marketplace and tap <strong>Add</strong> on anything you like.</p>
                <Button className="mt-6" onClick={onClose}>Start shopping <ArrowRight className="h-4 w-4" /></Button>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {rows.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800">
                    <Pic src={r.imageUrl || "/images/still-market.jpg"} alt={r.title} className="h-16 w-20 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[12.5px] font-bold leading-snug text-slate-900 dark:text-white">{r.title}</p>
                      <p className="mt-0.5 truncate text-[10.5px] text-slate-400">Seller · {r.sellerName}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-sky-600 tabular-nums">{fmtMoney(r.price, r.currency)}</span>
                        <button type="button" onClick={() => void remove(r.id)} aria-label={"Remove " + r.title} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-slate-400 hover:bg-rose-50 hover:text-rose-500 active:scale-90 dark:hover:bg-rose-500/10">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {step === "checkout" ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-900 px-4 py-3 text-white">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Total due</span>
                  <span className="text-xl font-black tabular-nums">{totalLabel}</span>
                </div>
              </div>
              <div>
                <SectionLabel>Payment options — tap to open details</SectionLabel>
                <div className="mt-2">
                  <PaymentAccordion methods={payments.data?.methods || []} amountLabel={totalLabel} slipUrl={receipt} onSlipChange={setReceipt} />
                </div>
              </div>
              <p className="flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] font-semibold leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                Pay the exact amount with any option above, upload your slip, then submit — the seller confirms by hand.
              </p>
            </div>
          ) : null}

          {step === "success" ? (
            <div className="flex min-h-[52vh] flex-col items-center justify-center px-6 text-center">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-emerald-50 dark:bg-emerald-500/10"><CheckCircle2 className="h-11 w-11 text-emerald-500" /></span>
              <h3 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">Payment submitted!</h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">Reference <strong className="text-slate-900 dark:text-white">#{orderId}</strong>. The seller will confirm your receipt shortly.</p>
              <Button className="mt-7" onClick={onClose}>Continue shopping <ChevronRight className="h-4 w-4" /></Button>
            </div>
          ) : null}
        </div>

        {step === "cart" && rows.length > 0 ? (
          <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] shadow-[0_-10px_28px_-18px_rgba(15,23,42,0.35)] dark:border-slate-700 dark:bg-slate-900">
            <div className="space-y-1 text-[12.5px]">
              <div className="flex justify-between font-semibold text-slate-500"><span>Items</span><span className="tabular-nums">{rows.length}</span></div>
              <div className="flex justify-between text-[15px] font-extrabold text-slate-900 dark:text-white"><span>Total</span><span className="tabular-nums">{totalLabel}</span></div>
            </div>
            <Button className="mt-3 w-full" size="lg" onClick={() => setStep("checkout")}>
              <Lock className="h-4 w-4" /> Proceed to Checkout · {totalLabel}
            </Button>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-[10.5px] font-bold text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Buyer protection · Human-confirmed payments
            </p>
          </footer>
        ) : null}

        {step === "checkout" ? (
          <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] dark:border-slate-700 dark:bg-slate-900">
            <Button className="w-full" size="lg" loading={busy} onClick={submitPayment}>
              <CheckCircle2 className="h-4.5 w-4.5" /> Submit payment for confirmation
            </Button>
            <button type="button" onClick={() => setStep("cart")} className="mt-2 inline-flex h-9 w-full cursor-pointer items-center justify-center text-xs font-extrabold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              Back to cart
            </button>
          </footer>
        ) : null}
      </aside>
    </div>
  );
}

/* --------------------------------------------------------------- main */

export function MarketplaceExperience() {
  const qc = useQueryClient();
  const { data: meData } = useMe();
  const me = meData?.user;
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [cartOpen, setCartOpen] = useState(false);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [quick, setQuick] = useState<Item | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [followed, setFollowed] = useState<number[]>([]);

  const items = useQuery({
    queryKey: ["market", q, category],
    queryFn: () => api<{ items: Item[] }>(`/api/market?action=list${q ? `&q=${encodeURIComponent(q)}` : ""}&category=${category}`),
    staleTime: 30_000,
  });
  const spaces = useQuery({
    queryKey: ["spaces-list"],
    queryFn: () => api<{ spaces: SpaceSummary[] }>("/api/spaces?action=list"),
    staleTime: 30_000,
  });
  const mySpace = useQuery({
    queryKey: ["my-space", me?.id],
    queryFn: () => api<{ space: SpaceSummary | null; needsRenewal: boolean; isExpired: boolean }>("/api/spaces?action=my_space"),
    enabled: Boolean(me),
    staleTime: 20_000,
  });
  const cart = useQuery({
    queryKey: ["cart"],
    queryFn: () => api<{ cart: { id: number }[] }>("/api/market?action=cart"),
    staleTime: 20_000,
    retry: false,
  });

  const space = mySpace.data?.space;
  const isExpired = mySpace.data?.isExpired || space?.status === "expired";
  const canSell = Boolean(me?.isVerified && space?.status === "approved" && !isExpired);
  const cartCount = cart.data?.cart?.length || 0;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const flash = useCallback((msg: string) => {
    notify.success(msg);
  }, []);

  const addToCart = async (item: Item, qty = 1) => {
    if (!me) {
      notify.error("Please sign in to add items to your cart.");
      return;
    }
    setAddingId(item.id);
    try {
      await api("/api/market?action=cart_add", {
        method: "POST",
        body: JSON.stringify({ item_id: item.id, title: item.title, price: item.price, currency: item.currency, image_url: item.images?.[0] || "", seller_id: item.sellerId, seller_name: item.sellerName }),
      });
      await qc.invalidateQueries({ queryKey: ["cart"] });
      flash("Added to cart");
    } catch (err) {
      notify.error((err as Error).message);
    } finally {
      setAddingId(null);
    }
  };

  const toggleFollow = async (s: SpaceSummary) => {
    try {
      const res = await api<{ following: boolean; followerCount: number }>("/api/spaces?action=follow", {
        method: "POST",
        body: JSON.stringify({ id: s.id }),
      });
      setFollowed((f) => (res.following ? [...f, s.id] : f.filter((i) => i !== s.id)));
      notify.success(res.following ? "Following " + s.spaceName : "Unfollowed " + s.spaceName);
      await qc.invalidateQueries({ queryKey: ["spaces-list"] });
    } catch (err) {
      notify.error((err as Error).message);
    }
  };

  const visible = useMemo(() => items.data?.items || [], [items.data]);

  return (
    <div className="w-full max-w-full overflow-x-clip pb-6">
      {/* Hero */}
      <section className="relative mb-5 overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700">
        <Pic src="/images/still-market.jpg" alt="Finetroubles Marketplace" className="duotone h-44 w-full object-cover sm:h-56" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f2447]/92 via-[#0f2447]/65 to-transparent" />
        <div className="absolute inset-y-0 left-0 flex flex-col justify-center px-5 sm:px-6">
          <SectionLabel className="text-sky-200">Finetroubles Marketplace</SectionLabel>
          <h1 className="mt-1.5 font-display text-[24px] font-black leading-tight text-white sm:text-[32px]">
            Verified Shops.<br />Human-Confirmed Deals.
          </h1>
          <p className="mt-2 max-w-md text-[11.5px] text-white/85">Only verified members can own a Marketplace Space ($32/month). Default currency USD with live conversion at checkout.</p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {canSell ? (
              <>
                <Link href="/MarketplaceSpace"><Button variant="green"><Store className="h-4 w-4" /> Open My Space</Button></Link>
                <Button variant="outline" onClick={() => setCartOpen(true)} className="relative">
                  <ShoppingBag className="h-4 w-4" /> Cart
                  {cartCount > 0 ? <span className="ml-1 grid h-4 min-w-4 place-items-center rounded-full bg-sky-500 px-1 text-[9px] font-bold text-white">{cartCount}</span> : null}
                </Button>
              </>
            ) : (
              <>
                <Button onClick={() => (me ? setSpaceOpen(true) : notify.error("Sign in to own a Marketplace Space."))}>
                  <Store className="h-4 w-4" /> Own a Marketplace Space ($32/mo)
                </Button>
                <Button variant="outline" onClick={() => setCartOpen(true)} className="relative">
                  <ShoppingBag className="h-4 w-4" /> Cart
                  {cartCount > 0 ? <span className="ml-1 grid h-4 min-w-4 place-items-center rounded-full bg-sky-500 px-1 text-[9px] font-bold text-white">{cartCount}</span> : null}
                </Button>
              </>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label={"Open cart, " + cartCount + " items"}
          className="absolute right-4 top-4 grid h-11 w-11 cursor-pointer place-items-center rounded-2xl bg-white/18 text-white backdrop-blur transition hover:bg-white/28 active:scale-95 sm:hidden"
        >
          <ShoppingBag className="h-5 w-5" />
          {cartCount > 0 ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-[#13294b]">{cartCount}</span> : null}
        </button>
      </section>

      {/* Space status banner */}
      {me ? (
        <div className="card mb-5 p-4">
          {!me.isVerified ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] font-bold text-slate-900 dark:text-white">Want to sell? Get the blue badge first.</p>
              <Link href="/Verification"><Button size="sm">Get Verified</Button></Link>
            </div>
          ) : !space ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] font-bold text-slate-900 dark:text-white">You're verified! Register your Marketplace Space ($32/mo).</p>
              <Button size="sm" onClick={() => setSpaceOpen(true)}>Apply for Space</Button>
            </div>
          ) : isExpired ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 p-3 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">
              <p className="text-[13px] font-bold">Space expired — renew ($32/month) to reopen your shop.</p>
              <Link href={"/MarketplaceSpace?id=" + space.id}><Button size="sm" variant="danger"><RefreshCw className="h-3.5 w-3.5" /> Renew</Button></Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BadgeCheck className="h-5 w-5 text-emerald-500" />
                <div>
                  <p className="text-[13px] font-bold text-slate-900 dark:text-white">{space.spaceName}</p>
                  <p className="text-[11px] text-slate-500">{space.expiryDate ? "Active until " + new Date(space.expiryDate).toISOString().slice(0, 10) : "Pending Admin approval"}</p>
                </div>
              </div>
              <Link href={"/MarketplaceSpace?id=" + space.id}><Button size="sm" variant="outline">View My Space</Button></Link>
            </div>
          )}
        </div>
      ) : null}

      {/* Verified spaces strip */}
      {(spaces.data?.spaces || []).length > 0 ? (
        <div className="mb-5">
          <SectionLabel>Verified Marketplace Spaces</SectionLabel>
          <div className="no-scrollbar mt-2 flex gap-3 overflow-x-auto pb-1">
            {(spaces.data?.spaces || []).map((sp) => (
              <div key={sp.id} className="card lift flex w-56 shrink-0 flex-col gap-2 p-3">
                <div className="flex items-center gap-2.5">
                  <Pic src={sp.passportPhotoUrl || "/images/still-market.jpg"} alt={sp.spaceName} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-[12.5px] font-bold text-slate-900 dark:text-white">
                      {sp.spaceName} <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    </p>
                    <p className="truncate text-[10.5px] text-slate-500">{sp.shopAddress}</p>
                    <p className="text-[10px] font-semibold text-sky-600">{fmtCoins(sp.followerCount)} followers</p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Link href={"/MarketplaceSpace?id=" + sp.id} className="flex-1"><Button size="sm" variant="outline" className="w-full">Visit</Button></Link>
                  <Button size="sm" variant={followed.includes(sp.id) ? "soft" : "green"} onClick={() => void toggleFollow(sp)}>Follow</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Search + filters */}
      <div className="card mb-5 p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search listings — microphone, mentorship, corolla…" className="pl-9" />
          </div>
          <div className="flex items-center gap-2">
            {q ? <Button size="sm" variant="ghost" onClick={() => setQ("")}>Clear</Button> : null}
            <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto">
              {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </Select>
          </div>
        </div>
      </div>

      {/* Listings */}
      {items.isLoading ? (
        <SkeletonList rows={3} />
      ) : items.isError ? (
        <ErrorState message={(items.error as Error).message} onRetry={() => items.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState title="No listings match that search" hint="Try another category, or open a Verified Space to list products." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((item) => (
            <ItemCard key={item.id} item={item} onOpen={() => setQuick(item)} onAdd={() => void addToCart(item, 1)} busy={addingId === item.id} />
          ))}
        </div>
      )}

      {/* Floating cart (thumb-reachable above the mobile tab bar) */}
      {cartCount > 0 && !cartOpen ? (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label={"Open cart, " + cartCount + " items"}
          className="fixed bottom-[4.75rem] right-4 z-[70] inline-flex h-14 items-center gap-2 rounded-full bg-slate-900 pl-4 pr-5 text-sm font-extrabold text-white shadow-[0_18px_40px_-12px_rgba(15,23,42,0.7)] transition hover:bg-slate-800 active:scale-95 md:bottom-7 md:right-7"
        >
          <span className="relative grid place-items-center">
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-slate-900">{cartCount}</span>
          </span>
          Cart
        </button>
      ) : null}

      {quick ? <QuickView item={quick} onClose={() => setQuick(null)} onAdd={(n) => { void addToCart(quick, n); setQuick(null); setCartOpen(true); }} /> : null}
      <SpaceModal open={spaceOpen} onClose={() => setSpaceOpen(false)} me={me} onDone={() => mySpace.refetch()} />
      {cartOpen ? <CartSheet onClose={() => setCartOpen(false)} /> : null}
    </div>
  );
}

export default MarketplaceExperience;
