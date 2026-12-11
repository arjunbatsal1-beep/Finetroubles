"use client";

import React, { useEffect } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X, CheckCircle2 } from "lucide-react";
import { formatMoney, type CurrencyCode } from "@/lib/i18n";

export type CartItem = {
  id: string;
  title: string;
  priceCents: number;
  imageUrl: string;
  sellerName: string;
  quantity: number;
};

/**
 * Mobile-safe cart drawer.
 *
 * The bug it fixes: a cart that renders inline makes the page taller than the
 * phone screen, so the bottom of the cart (totals + checkout) can never be seen.
 *
 * Fix, in order:
 *  1. `fixed inset-0`      -> the cart lives in its own layer, it never adds height to the page.
 *  2. `h-dvh`              -> 100dvh (dynamic viewport height) instead of 100vh, which is wrong on
 *                             mobile browsers because the address bar changes the visible height.
 *  3. flex column with a `min-h-0` scroll area -> only the items scroll; header and totals stay put.
 *  4. `overscroll-contain` -> scrolling the cart cannot drag the page behind it.
 *  5. body scroll lock     -> the page behind cannot move while the cart is open.
 *  6. safe-area padding    -> the checkout button is not hidden behind the iPhone home bar.
 */
export function CartDrawer({
  open,
  items,
  currency,
  onClose,
  onUpdateQuantity,
  onRemove,
  onClear,
  onCheckout,
  ordered,
}: {
  open: boolean;
  items: CartItem[];
  currency: CurrencyCode;
  onClose: () => void;
  onUpdateQuantity: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onCheckout: () => void;
  ordered: boolean;
}) {
  // Lock the page behind the cart while it is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Close with the Escape key (desktop).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const freeShippingThreshold = 5000;
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotal);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      {/* dimmed page behind */}
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* the cart itself: full screen on mobile, side panel on desktop */}
      <div className="absolute inset-x-0 bottom-0 top-0 flex h-dvh flex-col bg-white sm:inset-auto sm:right-0 sm:top-0 sm:h-dvh sm:w-full sm:max-w-md sm:rounded-none sm:shadow-2xl">
        {/* header — never scrolls */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#2563EB]" />
            <h2 className="text-sm font-bold text-slate-900">
              Your cart <span className="tabular-nums">({totalItems})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* ONLY this area scrolls */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                <ShoppingBag className="h-6 w-6 text-slate-400" />
              </div>
              <p className="text-sm font-bold text-slate-900">Your cart is empty</p>
              <p className="max-w-[220px] text-xs text-slate-500">
                Add something from the marketplace and it will show up here.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Keep shopping
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex gap-3 rounded-xl border border-slate-200 bg-white p-2.5"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-16 w-16 shrink-0 rounded-lg object-cover border border-slate-200"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="shrink-0 rounded-full p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500">Sold by {item.sellerName}</p>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full border border-slate-200">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-xs font-extrabold tabular-nums text-slate-900">
                        {formatMoney(item.priceCents * item.quantity, currency)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* totals + checkout — pinned, always visible */}
        {items.length > 0 && (
          <footer className="shrink-0 space-y-2.5 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {remainingForFreeShipping > 0 ? (
              <p className="text-[11px] text-slate-500">
                Add{" "}
                <span className="font-bold text-slate-900">
                  {formatMoney(remainingForFreeShipping, currency)}
                </span>{" "}
                more for free shipping.
              </p>
            ) : (
              <p className="text-[11px] font-semibold text-emerald-600">
                You unlocked free shipping.
              </p>
            )}

            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-extrabold tabular-nums text-slate-900">
                {formatMoney(subtotal, currency)}
              </span>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2563EB] py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] active:scale-[0.99] cursor-pointer"
            >
              {ordered ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Order placed</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  <span>Checkout · {formatMoney(subtotal, currency)}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClear}
              className="w-full rounded-full border border-slate-200 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
            >
              Clear cart
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
