"use client";

/**
 * Yahoo-Messenger style status bar for Messages — responsive on every screen.
 * Wraps onto two lines on small phones instead of overflowing.
 */

import { useEffect, useState } from "react";
import { Button, notify, cx } from "@/components/ui";
import { api } from "@/lib/api";

const OPTIONS = [
  { key: "available", label: "Available", dot: "bg-emerald-500" },
  { key: "busy", label: "Busy", dot: "bg-rose-500" },
  { key: "away", label: "Away", dot: "bg-amber-500" },
  { key: "invisible", label: "Invisible", dot: "bg-slate-400" },
];

export default function PresenceBar() {
  const [status, setStatus] = useState("available");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/chat?action=presence_get")
      .then((r) => r.json())
      .then((d) => { if (alive && d?.status) setStatus(d.status); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const set = async (next: string) => {
    const prev = status;
    setStatus(next);
    setSaving(true);
    try {
      await api("/api/chat", {
        method: "POST",
        body: JSON.stringify({ action: "presence_set", status: next }),
      });
      notify.success("Status updated to " + next);
    } catch (err) {
      setStatus(prev);
      notify.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card mb-4 flex flex-wrap items-center gap-x-2 gap-y-2 p-2.5 sm:p-3">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-slate-400">
        <span
          className={cx(
            "h-2.5 w-2.5 rounded-full",
            status === "available" ? "bg-emerald-500" : status === "busy" ? "bg-rose-500" : status === "away" ? "bg-amber-500" : "bg-slate-400",
            saving && "animate-pulse",
          )}
        />
        My status
      </span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => void set(o.key)}
            aria-pressed={status === o.key}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition active:scale-95 cursor-pointer",
              status === o.key
                ? "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/10"
                : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
            )}
          >
            <span className={"h-2 w-2 shrink-0 rounded-full " + o.dot} />
            <span className="truncate">{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
