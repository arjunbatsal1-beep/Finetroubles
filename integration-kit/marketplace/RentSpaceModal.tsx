"use client";

import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, CreditCard, Loader2, X } from "lucide-react";
import { formatMoney, type CurrencyCode } from "@/lib/i18n";
import type { PaymentMethod } from "@/lib/marketplace-admin";

export type RentableSpace = {
  id: string;
  title: string;
  description: string;
  location: string;
  priceCents: number;
  imageUrl: string;
  status: string;
};

/**
 * "Own a Marketplace Space" flow.
 * Same mobile-safe rules as the cart: fixed layer, 100dvh, only the body scrolls.
 */
export function RentSpaceModal({
  open,
  spaces,
  methods,
  instructions,
  paymentsEnabled,
  currency,
  onClose,
}: {
  open: boolean;
  spaces: RentableSpace[];
  methods: PaymentMethod[];
  instructions: string;
  paymentsEnabled: boolean;
  currency: CurrencyCode;
  onClose: () => void;
}) {
  const [spaceId, setSpaceId] = useState(spaces[0]?.id ?? "");
  const [months, setMonths] = useState(1);
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ spaceTitle: string; amountCents: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  const space = spaces.find((s) => s.id === spaceId) ?? spaces[0];
  const method = methods.find((m) => m.id === methodId) ?? methods[0];
  const amountCents = (space?.priceCents ?? 3200) * months;

  const submit = async () => {
    if (!space || !method || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/marketplace/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spaceId: space.id,
          paymentMethod: method.label,
          months,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "Could not send the request. Try again.");
        return;
      }
      setDone({ spaceTitle: data.request.spaceTitle, amountCents: data.request.amountCents });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Rent a space">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />

      <div className="absolute inset-x-0 bottom-0 top-0 flex h-dvh flex-col bg-white sm:inset-auto sm:right-0 sm:top-0 sm:h-dvh sm:w-full sm:max-w-md sm:shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#2563EB]" />
            <h2 className="text-sm font-bold text-slate-900">Own a Marketplace Space</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
          {done ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-bold text-emerald-900">Request sent to the admin</p>
              <p className="mt-1 text-xs text-emerald-800">
                {done.spaceTitle} · {formatMoney(done.amountCents, currency)}. The admin was notified
                and will confirm your space after the payment is verified.
              </p>
            </div>
          ) : (
            <>
              {!paymentsEnabled && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Payments are paused by the admin right now. You can still send a request.
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-900">Choose a space</label>
                <div className="space-y-2">
                  {spaces.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSpaceId(s.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                        spaceId === s.id
                          ? "border-[#2563EB] bg-blue-50"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <img
                        src={s.imageUrl}
                        alt={s.title}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-slate-900">
                          {s.title}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500">{s.location}</span>
                        <span className="block text-[11px] font-bold text-slate-800">
                          {formatMoney(s.priceCents, currency)}/month
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-900">How many months</label>
                <div className="flex gap-1.5">
                  {[1, 3, 6, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonths(m)}
                      className={`flex-1 rounded-full py-2 text-xs font-bold tabular-nums transition cursor-pointer ${
                        months === m
                          ? "bg-[#2563EB] text-white"
                          : "border border-slate-200 text-slate-600"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <CreditCard className="h-3.5 w-3.5" />
                  Payment method
                </label>
                {methods.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 p-3 text-xs text-slate-500">
                    No payment methods are configured yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {methods.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMethodId(m.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                          methodId === m.id
                            ? "border-[#2563EB] bg-blue-50"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-slate-900">{m.label}</span>
                          {m.detail ? (
                            <span className="block truncate text-[11px] text-slate-500">
                              {m.detail}
                            </span>
                          ) : null}
                        </span>
                        {methodId === m.id && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563EB]" />}
                      </button>
                    ))}
                  </div>
                )}
                {instructions ? (
                  <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                    {instructions}
                  </p>
                ) : null}
              </div>

              {error ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {error}
                </p>
              ) : null}
            </>
          )}
        </div>

        {!done && (
          <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-slate-600">Total</span>
              <span className="font-extrabold tabular-nums text-slate-900">
                {formatMoney(amountCents, currency)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy || !space || !method}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Building2 className="h-4 w-4" />}
              <span>{busy ? "Sending…" : "Send rent request"}</span>
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
