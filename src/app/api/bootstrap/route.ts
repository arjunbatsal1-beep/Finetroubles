import { NextResponse } from "next/server";
import { loadBootstrapData } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await loadBootstrapData();
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/bootstrap error:", err);
    return NextResponse.json({ ok: false, error: "Could not load Finetroubles." }, { status: 500 });
  }
}
