"use client";

import React from "react";

export function BrandMark({
  size = 32,
  accentColor = "#2563EB",
  showWordmark = true,
  wordmarkText = "Finetroubles",
  compact = false,
}: {
  size?: number;
  accentColor?: string;
  showWordmark?: boolean;
  wordmarkText?: string;
  compact?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="11" fill={accentColor} />
        <path
          d="M11 12.5C11 11.1193 12.1193 10 13.5 10H24.5C25.3284 10 26 10.6716 26 11.5C26 12.3284 25.3284 13 24.5 13H14.5V16.8H22C22.8284 16.8 23.5 17.4716 23.5 18.3C23.5 19.1284 22.8284 19.8 22 19.8H14.5V24.5C14.5 25.3284 13.8284 26 13 26C12.1716 26 11.5 25.3284 11.5 24.5V12.5H11Z"
          fill="#FFFFFF"
        />
        <circle cx="23.5" cy="23.5" r="3" fill="#34D399" />
      </svg>
      {showWordmark && (
        <span
          className={`font-extrabold tracking-tight whitespace-nowrap ${
            compact ? "text-base hidden sm:inline" : "text-lg"
          }`}
          style={{ color: "var(--ft-ink)" }}
        >
          {wordmarkText}
        </span>
      )}
    </span>
  );
}
