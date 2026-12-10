import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="ft-card max-w-sm w-full rounded-2xl p-8 text-center space-y-3">
        <div className="text-3xl font-extrabold ft-ink">404</div>
        <h1 className="text-base font-bold ft-ink">Member or page not found</h1>
        <p className="text-xs ft-ink-muted">
          This link may have moved or the member handle may be typed differently.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition"
        >
          Back to Finetroubles
        </Link>
      </div>
    </div>
  );
}
