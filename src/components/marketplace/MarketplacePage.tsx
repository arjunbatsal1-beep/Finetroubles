"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CreditCard,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  Truck,
} from "lucide-react";
import { CartDrawer, type CartItem } from "./CartDrawer";
import { RentSpaceModal, type RentableSpace } from "./RentSpaceModal";
import { formatMoney, type CurrencyCode } from "@/lib/i18n";
import type { PaymentMethod } from "@/lib/marketplace-admin";

export type MarketProduct = {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  category: string;
  imageUrl: string;
  sellerName: string;
  sellerHandle: string;
  sellerVerified: boolean;
};

const STORAGE_KEY = "ft-marketplace-cart-v1";

type StoredLine = { id: string; quantity: number };

function readStoredCart(): StoredLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredLine[]) : [];
    return Array.isArray(parsed) ? parsed.filter((l) => l && l.id && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function MarketplacePage({
  products,
  currency,
  paymentMethods,
  spaces,
  instructions,
  paymentsEnabled,
  showMethods,
}: {
  products: MarketProduct[];
  currency: CurrencyCode;
  paymentMethods: PaymentMethod[];
  spaces: RentableSpace[];
  instructions: string;
  paymentsEnabled: boolean;
  showMethods: boolean;
}) {
  const [rentOpen, setRentOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [sort, setSort] = useState<"featured" | "price-asc" | "price-desc" | "name">("featured");
  const [cartOpen, setCartOpen] = useState(false);
  const [ordered, setOrdered] = useState(false);
  const [lines, setLines] = useState<StoredLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLines(readStoredCart());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* private mode: cart still works for this visit */
    }
  }, [lines, hydrated]);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const cartItems: CartItem[] = lines
    .map((line) => {
      const product = byId.get(line.id);
      if (!product) return null;
      return {
        id: product.id,
        title: product.title,
        priceCents: product.priceCents,
        imageUrl: product.imageUrl,
        sellerName: product.sellerName,
        quantity: line.quantity,
      };
    })
    .filter((item): item is CartItem => item !== null);

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.category)))],
    [products]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = products.filter((p) => {
      const matchesCategory = category === "All" || p.category === category;
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });

    if (sort === "price-asc") list = [...list].sort((a, b) => a.priceCents - b.priceCents);
    if (sort === "price-desc") list = [...list].sort((a, b) => b.priceCents - a.priceCents);
    if (sort === "name") list = [...list].sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [products, query, category, sort]);

  const addToCart = (productId: string) => {
    setOrdered(false);
    setLines((prev) => {
      const existing = prev.find((l) => l.id === productId);
      if (existing) {
        return prev.map((l) =>
          l.id === productId ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { id: productId, quantity: 1 }];
    });
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setLines((prev) => prev.filter((l) => l.id !== productId));
      return;
    }
    setLines((prev) => prev.map((l) => (l.id === productId ? { ...l, quantity } : l)));
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] pb-16">
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2563EB] text-white">
              <Store className="h-4 w-4" />
            </span>
            <span>Finetroubles Market</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOrdered(false);
                setCartOpen(true);
              }}
              aria-label={`Open cart, ${totalItems} items`}
              data-testid="open-cart"
              className="relative inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:border-blue-300 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {totalItems > 0 && (
                <span
                  data-testid="cart-count"
                  className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2563EB] px-1 text-[10px] font-bold text-white tabular-nums"
                >
                  {totalItems}
                </span>
              )}
            </button>
            <Link
              href="/"
              className="hidden rounded-full px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 sm:inline"
            >
              Back to feed
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5">
        {/* hero — same wording as the live app */}
        <section className="mb-5 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 via-white to-emerald-50 p-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3 w-3" />
            <span>Verified Shops. Human-Confirmed Deals.</span>
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Finetroubles Marketplace
          </h1>
          <p className="mt-1 max-w-xl text-xs text-slate-600">
            Only verified members can own a Marketplace Space ({formatMoney(3200, currency)}
            /month). Default currency is USD with live currency conversion at checkout.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRentOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] cursor-pointer"
            >
              <Store className="h-3.5 w-3.5" />
              <span>Own a Marketplace Space ({formatMoney(3200, currency)}/mo)</span>
            </button>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
              <Truck className="h-3.5 w-3.5 text-[#2563EB]" />
              Free shipping over {formatMoney(5000, currency)}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
              <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />
              Every seller is verified
            </span>
          </div>
        </section>

        {/* payment methods — read from admin_settings, like the live app */}
        {showMethods && paymentMethods.length > 0 && (
          <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-900">Payment methods</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  paymentsEnabled
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {paymentsEnabled ? "Payments open" : "Payments paused"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {paymentMethods.map((method) => (
                <div
                  key={method.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{method.label}</p>
                    {method.detail ? (
                      <p className="truncate text-[10px] text-slate-500">{method.detail}</p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            {instructions ? (
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{instructions}</p>
            ) : null}
          </section>
        )}

        {/* rentable spaces */}
        {spaces.length > 0 && (
          <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-slate-900">Marketplace Spaces for rent</h2>
              <button
                type="button"
                onClick={() => setRentOpen(true)}
                className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                Rent one
              </button>
            </div>
            <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
              {spaces.map((space) => (
                <div
                  key={space.id}
                  className="w-56 shrink-0 overflow-hidden rounded-xl border border-slate-200"
                >
                  <img
                    src={space.imageUrl}
                    alt={space.title}
                    className="h-20 w-full object-cover"
                  />
                  <div className="p-2">
                    <p className="truncate text-[11px] font-bold text-slate-900">{space.title}</p>
                    <p className="truncate text-[10px] text-slate-500">{space.location}</p>
                    <p className="mt-1 text-[11px] font-extrabold tabular-nums text-slate-900">
                      {formatMoney(space.priceCents, currency)}/month
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* filters */}
        <section className="mb-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products or sellers..."
                className="h-10 w-full rounded-full border border-slate-200 bg-white pl-9 pr-4 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <label className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  category === cat
                    ? "bg-[#2563EB] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* product grid */}
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-900">No products match your search</p>
            <p className="mt-1 text-xs text-slate-500">Try a different word or category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((product) => {
              const inCart = cartItems.some((item) => item.id === product.id);
              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                >
                  <div className="relative aspect-[16/10] bg-slate-100">
                    <img
                      src={product.imageUrl}
                      alt={product.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                      {product.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-3.5">
                    <h3 className="text-sm font-bold leading-snug text-slate-900">
                      {product.title}
                    </h3>
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                      {product.description}
                    </p>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <span>Sold by</span>
                      <span className="font-semibold text-slate-800">{product.sellerName}</span>
                      {product.sellerVerified && (
                        <BadgeCheck className="h-3.5 w-3.5 fill-emerald-500 text-white" />
                      )}
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                      <span className="text-base font-extrabold tabular-nums text-slate-900">
                        {formatMoney(product.priceCents, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(product.id)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition active:scale-95 cursor-pointer ${
                          inCart
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                        }`}
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>{inCart ? "Add again" : "Add to cart"}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <RentSpaceModal
        open={rentOpen}
        spaces={spaces}
        methods={paymentMethods}
        instructions={instructions}
        paymentsEnabled={paymentsEnabled}
        currency={currency}
        onClose={() => setRentOpen(false)}
      />

      {/* the cart never grows the page — it is its own fixed layer */}
      <CartDrawer
        open={cartOpen}
        items={cartItems}
        currency={currency}
        ordered={ordered}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={updateQuantity}
        onRemove={(id) => updateQuantity(id, 0)}
        onClear={() => setLines([])}
        onCheckout={() => setOrdered(true)}
      />
    </div>
  );
}
