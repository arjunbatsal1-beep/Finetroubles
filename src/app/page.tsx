import React from "react";
import { loadBootstrapData } from "@/lib/bootstrap";
import { FinetroublesApp } from "@/components/FinetroublesApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await loadBootstrapData();
  return <FinetroublesApp initialData={initialData} />;
}
