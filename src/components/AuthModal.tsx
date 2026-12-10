"use client";

import React, { useState } from "react";
import { LogOut, UserCheck, X } from "lucide-react";
import type { SafeUser } from "@/lib/auth";
import { RoleBadge } from "./RoleBadge";

export function AuthModal({
  viewer,
  members,
  onClose,
  onAuthChanged,
}: {
  viewer: SafeUser | null;
  members: SafeUser[];
  onClose: () => void;
  onAuthChanged: (message: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<"switch" | "login" | "register">("switch");
  const [handle, setHandle] = useState("alexrivera");
  const [password, setPassword] = useState("finetroubles2026");
  const [displayName, setDisplayName] = useState("");
  const [location, setLocation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const demoAccounts = members.filter((m) => m.role !== "bot");

  const quickSwitch = async (targetHandle: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: targetHandle, demoQuickSwitch: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not switch account.");
        return;
      }
      await onAuthChanged(`Switched to ${data.user.displayName}`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Wrong handle or password.");
        return;
      }
      await onAuthChanged(`Welcome back, ${data.user.displayName}`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, handle, password, location }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not create account.");
        return;
      }
      await onAuthChanged(`Account created! Welcome, ${data.user.displayName}`);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await onAuthChanged("You are signed out.");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="ft-card w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b ft-border">
          <div>
            <h3 className="text-base font-bold ft-ink">Account</h3>
            <p className="text-xs ft-ink-muted">
              Switch accounts to test following between members.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 ft-ink-muted hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b ft-border text-xs font-bold">
          {(
            [
              ["switch", "Quick Switch"],
              ["login", "Sign In"],
              ["register", "New Account"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key);
                setError(null);
              }}
              className={`py-2.5 border-b-2 cursor-pointer transition ${
                mode === key
                  ? "border-[#2563EB] text-[#2563EB]"
                  : "border-transparent ft-ink-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium">
              {error}
            </div>
          ) : null}

          {mode === "switch" ? (
            <div className="space-y-2">
              {demoAccounts.map((acc) => {
                const active = viewer?.id === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void quickSwitch(acc.handle)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? "border-blue-400 bg-blue-50/70"
                        : "ft-border hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={acc.avatarUrl}
                        alt={acc.displayName}
                        className="w-9 h-9 rounded-full object-cover border ft-border"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {acc.displayName}
                          </span>
                          <RoleBadge isVerified={acc.isVerified} role={acc.role} />
                        </div>
                        <div className="text-xs text-slate-500">@{acc.handle}</div>
                      </div>
                    </div>
                    {active ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        <UserCheck className="w-3 h-3" />
                        Active
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-blue-600">Use</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : mode === "login" ? (
            <form onSubmit={(e) => void handleLogin(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold ft-ink mb-1">Handle</label>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="alexrivera"
                  required
                  className="w-full rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold ft-ink mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <p className="text-[11px] ft-ink-muted mt-1">
                  Demo password: <code className="font-mono">finetroubles2026</code>
                </p>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#2563EB] py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
              >
                {busy ? "Signing in…" : "Sign In"}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleRegister(e)} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold ft-ink mb-1">Display Name</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jordan Lee"
                  required
                  className="w-full rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold ft-ink mb-1">Handle</label>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="jordanlee"
                  required
                  className="w-full rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold ft-ink mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                  className="w-full rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold ft-ink mb-1">City (optional)</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Seattle, USA"
                  className="w-full rounded-xl border ft-border px-3.5 py-2 text-sm ft-ink bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#2563EB] py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
              >
                {busy ? "Creating…" : "Create Account"}
              </button>
            </form>
          )}

          {viewer ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLogout()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border ft-border py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
