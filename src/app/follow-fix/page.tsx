import React from "react";
import { loadBootstrapData } from "@/lib/bootstrap";
import { FollowFixShowcase } from "@/components/FollowFixShowcase";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Replace the Follow button — Finetroubles",
  description:
    "Drop-in replacement for the live Finetroubles Follow button with a unique PostgreSQL rule and double-tap protection.",
};

export default async function FollowFixPage() {
  const initialData = await loadBootstrapData();
  return <FollowFixShowcase initialData={initialData} />;
}
