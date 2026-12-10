"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  Loader2,
  ShieldCheck,
  UserMinus,
  UserPlus,
  Zap,
} from "lucide-react";
import type { BootstrapPayload } from "@/lib/bootstrap";
import type { LocaleCode } from "@/lib/i18n";
import { FollowProvider, useFollow } from "@/components/FollowProvider";
import { FollowIntegrityPanel } from "@/components/FollowIntegrityPanel";
import { BrandMark } from "@/components/BrandMark";

const BEFORE_CODE = `// OLD button recovered from your LIVE /Profile bundle
onClick={async () => {
  setFollowOverride((v) => !v);              // unlocked optimistic flip
  await api("/api/social?action=connect", {
    method: "POST",
    body: JSON.stringify({ target_id: user.id, type: "follow" }),
  });
  toast.success(isFollowing ? "Unfollowed" : "Following"); // stale label
  refetch();
}}
// Problems: no double-tap lock · same toggle intent every click
// · no UNIQUE(follower, target) rule in the database`;

const AFTER_CODE = `// NEW — one drop-in component (deliverables/follow-fix)
import { FollowButton } from "@/components/FollowButton";

const isFollowing = (data?.relations ?? []).some(
  (r) => r.connectionType === "follow"
);

<FollowButton
  targetId={user.id}
  targetName={user.fullName}
  initialFollowing={isFollowing}
  onChanged={() => refetch()}
/>

// Inside: synchronous per-person lock + 450ms cooldown,
// explicit expected_action, rollback on error, and the
// PostgreSQL UNIQUE(follower_id, target_id) rule.`;

export function FollowFixShowcase({ initialData }: { initialData: BootstrapPayload }) {
  const [toast, setToast] = useState<string | null>(null);
  const locale = ((initialData.viewer?.preferredLocale as LocaleCode) || "en") as LocaleCode;

  return (
    <FollowProvider
      key={initialData.viewer?.id ?? "guest"}
      viewerId={initialData.viewer?.id ?? null}
      locale={locale}
      initialFollowingIds={initialData.followIntegrity.followingIds}
      initialCounts={initialData.followIntegrity.counts}
      initialIntegrity={{
        totalFollowRows: initialData.followIntegrity.totalFollowRows,
        duplicatePairs: initialData.followIntegrity.duplicatePairs,
        uniqueConstraintActive: initialData.followIntegrity.uniqueConstraintActive,
        noSelfFollowActive: initialData.followIntegrity.noSelfFollowActive,
        recentLogs: initialData.followIntegrity.recentLogs,
      }}
      onToast={(message) => setToast(message)}
    >
      <div className="min-h-screen pb-16">
        <header
          className="sticky top-0 z-30 h-16 border-b backdrop-blur-md"
          style={{ backgroundColor: "rgba(255,255,255,0.9)", borderColor: "#e4e9f0" }}
        >
          <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2 text-[#16283f] hover:text-[#1c5d99] transition">
              <ArrowLeft className="w-4 h-4" />
              <BrandMark size={30} compact />
            </Link>
            <div className="flex items-center gap-2">
              <a
                href="/downloads/finetroubles-follow-fix-kit.zip"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1c5d99] px-4 py-2 text-xs font-bold text-white hover:brightness-110 cursor-pointer transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download replacement kit (.zip)</span>
              </a>
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
          {/* Hero */}
          <section className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              Task 1 · Ready to replace the button on finetroubles.vercel.app
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#16283f]">
              Your live Follow button — fixed and ready to drop in
            </h1>
            <p className="text-sm sm:text-[15px] text-[#5f6f84] max-w-3xl leading-relaxed">
              I read the JavaScript running on your real website and found the exact Follow
              button on the <strong>/Profile</strong> page. Below is a live, working replica
              styled with your app&rsquo;s own colors (<code className="font-mono text-xs bg-slate-100 px-1 rounded">#1c5d99</code> brand),
              connected to the corrected database engine. Tap it, double-tap it fast, then
              download the kit to replace the old one in your codebase.
            </p>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
            <div className="space-y-6 min-w-0">
              {/* Live replica of their Profile card */}
              <section
                className="rounded-2xl overflow-hidden bg-white border shadow-[0_10px_30px_rgba(22,40,63,0.08)]"
                style={
                  {
                    borderColor: "#e4e9f0",
                    "--ft-brand": "#1c5d99",
                    "--ft-ink": "#16283f",
                    "--ft-muted": "#5f6f84",
                    "--ft-border": "#e4e9f0",
                    "--ft-tint": "#eaf2fa",
                  } as React.CSSProperties
                }
              >
                <div className="relative h-40 sm:h-44 bg-[#101826]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://finetroubles.vercel.app/images/hero-crowd.jpg"
                    alt="Finetroubles community cover"
                    className="w-full h-full object-cover opacity-95"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-black/45 backdrop-blur px-2.5 py-1 text-[10px] font-bold text-white inline-flex items-center gap-1">
                    <ExternalLink className="w-3 h-3" />
                    Replica of finetroubles.vercel.app/Profile
                  </span>
                </div>

                <div className="px-5 pb-5">
                  <div className="flex flex-wrap items-end justify-between gap-3 -mt-10 mb-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="https://finetroubles.vercel.app/images/hero-young.jpg"
                      alt="Amaka Okonkwo"
                      className="w-20 h-20 rounded-full object-cover border-4 border-white shadow bg-white"
                    />
                    <div className="flex items-center gap-2 pb-1">
                      <a
                        href="https://finetroubles.vercel.app/Profile?id=1"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 h-9 text-[12.5px] font-bold transition cursor-pointer"
                        style={{ borderColor: "#e4e9f0", color: "#16283f", background: "#fff" }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        View live profile
                      </a>
                      <ReplicaFollowButton />
                    </div>
                  </div>

                  <h2 className="text-lg font-extrabold text-[#16283f]">Amaka Okonkwo</h2>
                  <p className="text-xs text-[#5f6f84]">@amaka · Lagos, Nigeria</p>
                  <p className="text-[13px] text-[#16283f]/80 mt-2 leading-relaxed">
                    Product designer. I collect vinyl and bad puns.
                  </p>

                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      ["Posts", "1"],
                      ["Followers", "4,820"],
                      ["Following", "312"],
                      ["Friends", "184"],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-2xl border px-3.5 py-2.5 text-center"
                        style={{ borderColor: "#eef1f6", background: "#f8fafc" }}
                      >
                        <p className="text-base font-extrabold tabular-nums text-[#16283f]">{value}</p>
                        <p className="text-[11px] font-semibold text-[#5f6f84]">{label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-blue-100 bg-[#eaf2fa]/70 px-3.5 py-2.5 text-[12px] text-[#16283f]">
                    <Zap className="w-4 h-4 text-[#1c5d99] shrink-0 mt-0.5" />
                    <span>
                      This button is wired to the corrected engine: tap <strong>Follow</strong> →{" "}
                      <strong>Following</strong>; tap again → <strong>Follow</strong>. Fast double
                      taps are blocked and every pair is saved once in PostgreSQL.
                    </span>
                  </div>
                </div>
              </section>

              {/* Before / After */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CodeCard title="The old button (live now)" code={BEFORE_CODE} tone="old" />
                <CodeCard title="The replacement" code={AFTER_CODE} tone="new" />
              </div>

              {/* Install steps */}
              <section className="bg-white rounded-2xl border p-5 space-y-4" style={{ borderColor: "#e4e9f0" }}>
                <h3 className="text-base font-extrabold text-[#16283f]">Install into your app in 5 simple steps</h3>
                <ol className="space-y-3">
                  {[
                    {
                      icon: <FileCode2 className="w-4 h-4" />,
                      text: (
                        <>
                          Copy <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">FollowButton.tsx</code> from
                          the ZIP into <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">src/components/</code>.
                        </>
                      ),
                    },
                    {
                      icon: <CheckCircle2 className="w-4 h-4" />,
                      text: <>Replace the old connect-button on <strong>app/Profile/page.tsx</strong> with <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">&lt;FollowButton …/&gt;</code> (exact code is in <strong>INSTALL.md</strong>).</>,
                    },
                    {
                      icon: <Database className="w-4 h-4" />,
                      text: <>Run <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">database-unique-rule.sql</code> in your Neon SQL Editor (project sparkling-dew-50016371).</>,
                    },
                    {
                      icon: <ShieldCheck className="w-4 h-4" />,
                      text: <>Optional: add <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">social-connect-patch.ts</code> to make <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">/api/social?action=connect</code> idempotent.</>,
                    },
                    {
                      icon: <Download className="w-4 h-4" />,
                      text: <>Deploy with <code className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">npx vercel --prod</code>, or push to GitHub (Task 2) so Vercel deploys from the repo.</>,
                    },
                  ].map((step, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#1c5d99] text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                        {i + 1}
                      </span>
                      <span className="text-[13px] text-[#16283f]/85 leading-relaxed pt-0.5">{step.text}</span>
                    </li>
                  ))}
                </ol>

                <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: "#eef1f6" }}>
                  <a href="/downloads/follow-fix/1-replace-button-in-your-live-app/FollowButton.tsx" className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold text-[#1c5d99] hover:bg-[#eaf2fa] cursor-pointer" style={{ borderColor: "#cfe0f2" }}>
                    <FileCode2 className="w-3.5 h-3.5" /> FollowButton.tsx
                  </a>
                  <a href="/downloads/follow-fix/1-replace-button-in-your-live-app/INSTALL.md" className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold text-[#1c5d99] hover:bg-[#eaf2fa] cursor-pointer" style={{ borderColor: "#cfe0f2" }}>
                    <FileCode2 className="w-3.5 h-3.5" /> INSTALL.md
                  </a>
                  <a href="/downloads/follow-fix/1-replace-button-in-your-live-app/database-unique-rule.sql" className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold text-[#1c5d99] hover:bg-[#eaf2fa] cursor-pointer" style={{ borderColor: "#cfe0f2" }}>
                    <Database className="w-3.5 h-3.5" /> migration.sql
                  </a>
                  <a href="/downloads/finetroubles-follow-fix-kit.tar.gz" className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold text-[#5f6f84] hover:bg-slate-50 cursor-pointer" style={{ borderColor: "#e4e9f0" }}>
                    <Download className="w-3.5 h-3.5" /> .tar.gz
                  </a>
                </div>
              </section>
            </div>

            {/* Right rail: live DB verification + access note */}
            <aside className="space-y-4">
              <FollowIntegrityPanel members={initialData.members} />

              <section className="bg-white rounded-2xl border p-5 space-y-3" style={{ borderColor: "#e4e9f0" }}>
                <h3 className="text-sm font-extrabold text-[#16283f]">Why can&rsquo;t I push straight to your Vercel?</h3>
                <p className="text-xs text-[#5f6f84] leading-relaxed">
                  This build workspace is a separate sandbox. It has no login token for your
                  GitHub repo <code className="font-mono">arjunbatsal1-beep/Finetroubles</code> (currently empty),
                  no Vercel token, and no connection string for your Neon project
                  <code className="font-mono"> sparkling-dew-50016371</code>.
                </p>
                <p className="text-xs text-[#5f6f84] leading-relaxed">
                  Add a GitHub token as a workspace secret and send <strong>Task 2</strong>, and I
                  will commit and push the complete code for backup. The ZIP above already contains
                  the exact replacement kit if you want to ship the button fix immediately.
                </p>
                <Link
                  href="/"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#16283f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0d1a2b] cursor-pointer transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to the working Finetroubles preview
                </Link>
              </section>
            </aside>
          </div>
        </main>

        {toast ? (
          <div
            role="status"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#16283f] text-white px-4 py-2 text-xs font-bold shadow-xl inline-flex items-center gap-2 max-w-[92vw] truncate"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{toast}</span>
          </div>
        ) : null}
      </div>
    </FollowProvider>
  );
}

function ReplicaFollowButton() {
  const { isFollowing, isPending, toggleFollow } = useFollow();
  const targetId = "usr-amaka";
  const following = isFollowing(targetId);
  const busy = isPending(targetId);
  const [hovered, setHovered] = useState(false);
  const showUnfollow = following && hovered && !busy;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (busy) return;
        void toggleFollow(targetId, "live-profile-replica");
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      disabled={busy}
      aria-pressed={following}
      aria-busy={busy}
      data-testid="replica-live-follow-btn"
      className={[
        "inline-flex items-center justify-center gap-1.5 h-9 min-w-[118px] px-4 rounded-lg text-[12.5px] font-bold whitespace-nowrap transition-all duration-150 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c5d99]/40 disabled:cursor-wait",
        busy
          ? following
            ? "border bg-white text-[#5f6f84] opacity-80"
            : "bg-[#1c5d99] text-white opacity-80"
          : showUnfollow
            ? "border border-rose-200 bg-rose-50 text-rose-600"
            : following
              ? "border bg-white text-[#16283f] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              : "bg-[#1c5d99] text-white shadow-[0_1px_2px_rgba(28,93,153,0.35)] hover:brightness-110",
      ].join(" ")}
      style={following && !showUnfollow && !busy ? { borderColor: "#e4e9f0" } : undefined}
    >
      {busy ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>…</span>
        </>
      ) : showUnfollow ? (
        <>
          <UserMinus className="w-4 h-4" />
          <span>Unfollow</span>
        </>
      ) : following ? (
        <>
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Following</span>
        </>
      ) : (
        <>
          <UserPlus className="w-4 h-4" />
          <span>Follow</span>
        </>
      )}
    </button>
  );
}

function CodeCard({ title, code, tone }: { title: string; code: string; tone: "old" | "new" }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl border overflow-hidden bg-[#0d1a2b] border-slate-800 flex flex-col">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
        <span className="text-[11px] font-bold text-slate-200 inline-flex items-center gap-1.5">
          {tone === "new" ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <FileCode2 className="w-3.5 h-3.5 text-rose-300" />
          )}
          {title}
        </span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-white/20 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-4 text-[11px] leading-relaxed text-slate-300 font-mono overflow-x-auto whitespace-pre">
        {code}
      </pre>
    </div>
  );
}
