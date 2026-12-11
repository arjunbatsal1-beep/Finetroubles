"use client";

/**
 * Finetroubles payment options — accordion style.
 *
 * Each payment option collapses into a single button. Members tap it to open
 * the full details (account numbers, links, wallets), the admin's written
 * instructions, and the payment-slip upload for that option — instead of every
 * option dumping its details on the page at once.
 */

import { useState } from "react";
import {
  Banknote,
  Check,
  ChevronDown,
  Copy,
  CreditCard,
  ExternalLink,
  Gift,
  Landmark,
  Upload,
  Wallet,
} from "lucide-react";
import { notify } from "@/components/ui";

export type PaymentMethod = {
  id: string;
  payment_type: "bank_transfer" | "card_payment_link" | "payment_link" | "crypto" | "paypal" | "gift_card";
  label: string;
  region?: string;
  bank_name?: string;
  account_holder?: string;
  account_number?: string;
  iban?: string;
  swift_code?: string;
  routing_number?: string;
  currency?: string;
  card_link?: string;
  payment_link_name?: string;
  payment_link?: string;
  crypto_currency?: string;
  crypto_network?: string;
  crypto_wallet?: string;
  paypal_email?: string;
  paypal_link?: string;
  gift_card_brands?: string[];
  instructions?: string;
};

function iconFor(type: PaymentMethod["payment_type"]) {
  if (type === "crypto") return Wallet;
  if (type === "card_payment_link" || type === "payment_link") return CreditCard;
  if (type === "paypal") return Banknote;
  if (type === "gift_card") return Gift;
  return Landmark;
}

function detailLines(m: PaymentMethod): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = [];
  if (m.account_number) out.push({ label: m.bank_name || "Bank account", value: [m.bank_name, m.account_holder, m.account_number].filter(Boolean).join(" · ") });
  if (m.iban) out.push({ label: "IBAN", value: m.iban });
  if (m.swift_code) out.push({ label: "SWIFT / BIC", value: m.swift_code });
  if (m.routing_number) out.push({ label: "Routing number", value: m.routing_number });
  if (m.crypto_wallet) out.push({ label: `${m.crypto_currency || "Crypto"} (${m.crypto_network || "network"})`, value: m.crypto_wallet });
  if (m.paypal_email) out.push({ label: "PayPal email", value: m.paypal_email });
  if (m.gift_card_brands?.length) out.push({ label: "Accepted gift cards", value: m.gift_card_brands.join(", ") });
  if (!out.length && !m.card_link && !m.payment_link && !m.paypal_link) out.push({ label: m.label, value: "Contact support for payment details." });
  return out;
}

export function PaymentAccordion({
  methods,
  amountLabel,
  slipUrl,
  onSlipChange,
  accent = "var(--ft-brand, #13294b)",
}: {
  methods: PaymentMethod[];
  /** e.g. "$32.00" or "$147.00" — shown on each collapsed button */
  amountLabel?: string;
  /** Controlled receipt/slip URL (uploaded by the member) */
  slipUrl?: string;
  onSlipChange?: (url: string) => void;
  accent?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const uploadSlip = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      onSlipChange?.(data.url);
      notify.success("Payment slip uploaded ✓");
    } catch (err) {
      notify.error((err as Error).message || "Could not upload slip");
    } finally {
      setBusy(false);
    }
  };

  if (!methods.length) {
    return (
      <p className="rounded-2xl bg-slate-50 p-3.5 text-[12px] text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        No payment methods are enabled yet. Admin can add them in Admin Panel → Payments Hub.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {methods.map((m) => {
        const Icon = iconFor(m.payment_type);
        const open = openId === m.id;
        const lines = detailLines(m);
        const link = m.card_link || m.payment_link || m.paypal_link;
        return (
          <div key={m.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60">
            {/* Collapsed = one clean button */}
            <button
              type="button"
              onClick={() => setOpenId(open ? null : m.id)}
              aria-expanded={open}
              className="flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-700/40"
            >
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"
                style={{ backgroundColor: accent }}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-extrabold text-slate-900 dark:text-white">{m.label}</span>
                <span className="block truncate text-[11px] font-semibold text-slate-400">
                  {m.payment_type.replace(/_/g, " ")}
                  {m.currency ? ` · ${m.currency}` : ""}
                  {m.region && m.region !== "all" ? ` · ${m.region}` : ""}
                </span>
              </span>
              {amountLabel ? (
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-700 tabular-nums dark:bg-slate-700 dark:text-slate-100">
                  {amountLabel}
                </span>
              ) : null}
              <ChevronDown className={"h-4 w-4 shrink-0 text-slate-400 transition " + (open ? "rotate-180" : "")} />
            </button>

            {/* Expanded = details + instructions + slip upload */}
            {open ? (
              <div className="space-y-3 border-t border-slate-100 px-3.5 pb-3.5 pt-3 dark:border-slate-700">
                <div className="space-y-1.5">
                  {lines.map((l) => (
                    <div key={l.label} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-900/50">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{l.label}</p>
                        <p className="break-all text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">{l.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(l.value).catch(() => {});
                          notify.success("Copied — " + l.label);
                        }}
                        aria-label={"Copy " + l.label}
                        className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-sky-300 hover:text-sky-600 active:scale-90 dark:border-slate-600 dark:bg-slate-800"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {m.instructions ? (
                  <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-[11.5px] font-semibold leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                    {m.instructions}
                  </p>
                ) : null}

                {link ? (
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-bold text-white transition hover:brightness-110"
                    style={{ backgroundColor: accent }}
                  >
                    <CreditCard className="h-4 w-4" /> {m.payment_link_name || "Pay online"} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}

                {onSlipChange ? (
                  <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-[12px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 dark:border-slate-600 dark:text-slate-300">
                    <Upload className="h-4 w-4" />
                    {busy ? "Uploading slip…" : slipUrl ? "Replace payment slip" : "Upload payment slip (receipt)"}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadSlip(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                ) : null}

                {slipUrl ? (
                  <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-600">
                    <Check className="h-4 w-4" /> Slip uploaded ✓
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default PaymentAccordion;
