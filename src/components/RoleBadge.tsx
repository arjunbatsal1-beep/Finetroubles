"use client";

import React from "react";
import { BadgeCheck, Bot, Shield } from "lucide-react";

export function RoleBadge({
  isVerified,
  role,
  showText = false,
}: {
  isVerified?: boolean;
  role?: string;
  showText?: boolean;
}) {
  if (role === "bot") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200/80 shrink-0"
        title="Automated Bot"
      >
        <Bot className="w-3 h-3" />
        <span>Bot</span>
      </span>
    );
  }
  if (role === "moderator") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200/80 shrink-0"
        title="Community Moderator"
      >
        <Shield className="w-3 h-3" />
        {showText ? <span>Mod</span> : null}
      </span>
    );
  }
  if (isVerified) {
    return (
      <span
        className="inline-flex items-center gap-0.5 text-emerald-500 shrink-0"
        title="Verified Member"
      >
        <BadgeCheck className="w-4 h-4 fill-emerald-500 text-white" />
        {showText ? (
          <span className="text-[11px] font-semibold text-emerald-700">Verified</span>
        ) : null}
      </span>
    );
  }
  return null;
}
