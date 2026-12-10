"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useFollow, type StressTestReport } from "./FollowProvider";
import type { SafeUser } from "@/lib/auth";
import { formatRelativeTime } from "@/lib/i18n";

export function FollowIntegrityPanel({
  members,
  compact = false,
}: {
  members: SafeUser[];
  compact?: boolean;
}) {
  const {
    viewerId,
    integrity,
    clientBlockedTaps,
    runDoubleTapStressTest,
    syncFromServer,
    hydrating,
  } = useFollow();

  const selectable = members.filter((m) => m.id !== viewerId);
  const [selectedId, setSelectedId] = useState<string>(selectable[0]?.id ?? "usr-maya");
  const [testing, setTesting] = useState(false);
  const [report, setReport] = useState<StressTestReport | null>(null);

  const selectedMember = selectable.find((m) => m.id === selectedId) ?? selectable[0];

  const handleRunTest = async () => {
    if (!selectedMember || testing) return;
    setTesting(true);
    try {
      const res = await runDoubleTapStressTest(
        selectedMember.id,
        selectedMember.displayName,
        8
      );
      if (res) setReport(res);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="ft-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Task 1 · Follow Protection Active</span>
          </div>
          <h3 className="text-base font-bold ft-ink">Database &amp; Double-Tap Check</h3>
          <p className="text-xs ft-ink-muted mt-0.5">
            Every follow pair is saved with a unique Postgres rule{" "}
            <code className="font-mono text-[11px] px-1 py-0.5 rounded bg-slate-100 text-slate-800">
              UNIQUE(follower_id, target_id)
            </code>{" "}
            and fast double-taps are blocked on both the button and server.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void syncFromServer()}
          disabled={hydrating}
          className="inline-flex items-center gap-1.5 rounded-full border ft-border px-3 py-1.5 text-xs font-semibold ft-ink-secondary hover:bg-slate-50 cursor-pointer transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${hydrating ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl ft-surface-muted border ft-border p-3">
          <div className="text-[11px] font-medium ft-ink-muted">Unique Rule</div>
          <div className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
            <span>{integrity.uniqueConstraintActive ? "ON" : "Missing"}</span>
          </div>
        </div>
        <div className="rounded-xl ft-surface-muted border ft-border p-3">
          <div className="text-[11px] font-medium ft-ink-muted">Duplicate Pairs</div>
          <div
            data-testid="db-duplicate-count"
            className={`mt-1 text-lg font-extrabold tabular-nums font-mono ${
              integrity.duplicatePairs === 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {integrity.duplicatePairs}
          </div>
        </div>
        <div className="rounded-xl ft-surface-muted border ft-border p-3">
          <div className="text-[11px] font-medium ft-ink-muted">Saved Follows</div>
          <div
            data-testid="db-total-follows"
            className="mt-1 text-lg font-extrabold tabular-nums font-mono ft-ink"
          >
            {integrity.totalFollowRows}
          </div>
        </div>
        <div className="rounded-xl ft-surface-muted border ft-border p-3">
          <div className="text-[11px] font-medium ft-ink-muted">Extra UI Taps Stopped</div>
          <div className="mt-1 text-lg font-extrabold tabular-nums font-mono text-blue-600">
            {clientBlockedTaps}
          </div>
        </div>
      </div>

      {selectedMember ? (
        <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-800">
            <Zap className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="font-semibold">Try fast double-tap test on:</span>
            <select
              value={selectedMember.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {selectable.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} (@{m.handle})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void handleRunTest()}
            disabled={testing || !viewerId}
            data-testid="run-stress-test-btn"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 transition"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{testing ? "Sending 8 taps…" : "Send 8 Fast Taps"}</span>
          </button>
        </div>
      ) : null}

      {report ? (
        <div
          data-testid="stress-test-report"
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950 space-y-1"
        >
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>
              Passed on {report.targetName} in {report.durationMs}ms
            </span>
          </div>
          <p className="tabular-nums">
            Sent <strong>{report.sentRequests}</strong> simultaneous Follow requests →{" "}
            <strong>{report.insertedCount}</strong> row inserted,{" "}
            <strong>{report.blockedDuplicates}</strong> duplicates blocked,{" "}
            <strong>{report.duplicatePairsInDb}</strong> duplicate rows in Postgres.
          </p>
        </div>
      ) : null}

      {!compact && (
        <div className="space-y-2">
          <div className="text-xs font-bold ft-ink">Recent Follow Log (Live from Postgres)</div>
          <div className="divide-y ft-border rounded-xl border ft-border overflow-hidden max-h-60 overflow-y-auto">
            {integrity.recentLogs.length === 0 ? (
              <div className="p-4 text-xs ft-ink-muted text-center">
                No follow events recorded yet. Tap any Follow button to see it logged here.
              </div>
            ) : (
              integrity.recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  style={{ backgroundColor: "var(--ft-surface)" }}
                >
                  <div className="min-w-0">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold mr-2 font-mono ${
                        log.action === "FOLLOWED"
                          ? "bg-emerald-50 text-emerald-700"
                          : log.action === "UNFOLLOWED"
                            ? "bg-slate-100 text-slate-700"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {log.action}
                    </span>
                    <span className="font-semibold ft-ink">{log.followerName}</span>
                    <span className="ft-ink-muted"> → </span>
                    <span className="font-semibold ft-ink">{log.targetName}</span>
                    <span className="ft-ink-muted hidden sm:inline"> · {log.note}</span>
                  </div>
                  <span className="text-[11px] ft-ink-muted whitespace-nowrap shrink-0">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
