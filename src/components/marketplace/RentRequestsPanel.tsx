"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, CheckCircle2, RefreshCw } from "lucide-react";
import { formatMoney, formatRelativeTime, type CurrencyCode } from "@/lib/i18n";

type RentRequest = {
  id: number;
  spaceTitle: string;
  requesterName: string;
  paymentMethod: string;
  months: number;
  amountCents: number;
  status: "pending" | "approved" | "paid" | "rejected";
  createdAt: string;
};

/**
 * Admin panel: every "someone wants to rent a space" request.
 * The request is created the moment a member submits the rent form, and an
 * admin notification is inserted at the same time.
 */
export function RentRequestsPanel({ currency }: { currency: CurrencyCode }) {
  const [requests, setRequests] = useState<RentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/marketplace/rent-requests", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not load rent requests.");
        return;
      }
      setRequests(data.requests ?? []);
    } catch {
      setError("Network error while loading rent requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = async (id: number, status: RentRequest["status"]) => {
    const res = await fetch("/api/marketplace/rent-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    }
  };

  const pending = requests.filter((r) => r.status === "pending").length;

  return (
    <section className="ft-card rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#2563EB]" />
          <h3 className="text-sm font-bold ft-ink">Space rent requests</h3>
          {pending > 0 ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 tabular-nums">
              {pending} waiting
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full border ft-border px-2.5 py-1 text-[11px] font-semibold ft-ink-secondary hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      </div>

      {loading ? (
        <p className="text-xs ft-ink-muted">Loading rent requests…</p>
      ) : error ? (
        <p className="text-xs text-rose-600">{error}</p>
      ) : requests.length === 0 ? (
        <p className="text-xs ft-ink-muted">
          No rent requests yet. When a member taps "Own a Marketplace Space", it appears here and an
          admin notification is created.
        </p>
      ) : (
        <div className="divide-y ft-border">
          {requests.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold ft-ink">{r.spaceTitle}</p>
                <p className="text-[11px] ft-ink-muted">
                  {r.requesterName} · {r.months} month(s) · {r.paymentMethod} ·{" "}
                  {formatMoney(r.amountCents, currency)} · {formatRelativeTime(r.createdAt)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    r.status === "pending"
                      ? "bg-amber-50 text-amber-700"
                      : r.status === "rejected"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {r.status}
                </span>
                {r.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void update(r.id, "approved")}
                      className="rounded-full bg-[#2563EB] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void update(r.id, "rejected")}
                      className="rounded-full border ft-border px-2.5 py-1 text-[10px] font-bold ft-ink-secondary hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      Reject
                    </button>
                  </>
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
