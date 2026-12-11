"use client";

/**
 * Store photo editor — used by both sellers (their own store) and admins.
 * Uploads through /api/upload (with client-side compression) or accepts a URL.
 */

import { useState } from "react";
import { Camera, Image as ImageIcon, Loader2, Trash2, Link2, Check } from "lucide-react";
import { notify, Button } from "@/components/ui";
import { compressBeforeUpload, formatBytes } from "@/lib/compress";

export default function StorePhotoEditor({
  value,
  onChange,
  size = 96,
  label = "Store photo",
  isAdmin = false,
}: {
  value: string;
  onChange: (url: string) => void;
  size?: number;
  label?: string;
  /** Admins may clear/reset a seller's photo too. */
  isAdmin?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const pick = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const { file: toSend, compressedSize, originalSize, skipped } = await compressBeforeUpload(file);
      if (!skipped && compressedSize < originalSize) {
        notify.info("Optimised " + formatBytes(originalSize) + " → " + formatBytes(compressedSize));
      }
      const fd = new FormData();
      fd.append("file", toSend);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      onChange(data.url);
      notify.success("Store photo updated ✓");
    } catch (err) {
      notify.error((err as Error).message || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} className="h-full w-full rounded-2xl border border-white object-cover shadow-md" />
        ) : (
          <span
            className="grid h-full w-full place-items-center rounded-2xl border border-white bg-gradient-to-br from-[var(--ft-brand)] to-sky-500 text-white shadow-md"
            style={{ width: size, height: size }}
          >
            <ImageIcon className="h-1/2 w-1/2" />
          </span>
        )}

        <label
          className="absolute -bottom-1.5 -right-1.5 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-[var(--ft-brand)] text-white shadow-lg ring-2 ring-white transition hover:brightness-110 active:scale-90"
          title="Upload new store photo"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-[12px] font-bold text-slate-700 dark:text-slate-200">{label}</p>
        <div className="flex flex-wrap gap-1.5">
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Camera className="h-3.5 w-3.5" /> Upload from device
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={busy}
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => setShowUrl((s) => !s)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[11.5px] font-bold text-slate-600 transition hover:border-sky-300 hover:text-sky-600 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <Link2 className="h-3.5 w-3.5" /> Use a URL
          </button>
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange("");
                notify.success("Store photo cleared — upload a new one");
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 text-[11.5px] font-bold text-rose-600 transition hover:bg-rose-50 active:scale-95 dark:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          ) : null}
        </div>

        {showUrl ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <input
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://…/store-photo.jpg"
              className="h-9 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-3 text-[12px] outline-none focus:border-sky-300 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <Button
              size="sm"
              onClick={() => {
                if (!urlDraft.trim()) return;
                onChange(urlDraft.trim());
                setUrlDraft("");
                setShowUrl(false);
                notify.success("Store photo set from URL ✓");
              }}
            >
              <Check className="h-3.5 w-3.5" /> Apply
            </Button>
          </div>
        ) : null}

        {isAdmin ? (
          <p className="text-[10.5px] font-semibold text-amber-600">Admin action — this change is applied to the seller's live store.</p>
        ) : null}
      </div>
    </div>
  );
}
