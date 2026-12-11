import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Premium AI voice for Flowy (optional).
 *
 * Pocketsflow's Flowy uses Google-Gemini voices + Whisper speech-to-text on
 * Cloudflare Workers AI. Their exact voice asset cannot be copied, so this
 * route lets Finetroubles generate a comparable neural voice with YOUR OWN key.
 *
 * Add these two environment variables in Vercel → Project → Settings →
 * Environment Variables and this endpoint starts returning real AI audio:
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_API_TOKEN
 * (Workers AI model: @cf/myshell-ai/melotts)
 *
 * Without keys it answers 503 and the widget transparently falls back to the
 * most natural voice installed on the member's device.
 */

type TtsBody = { text?: string; lang?: string };

export async function OPTIONS() {
  const ready = Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
  return NextResponse.json({ ok: true, provider: ready ? "cloudflare-workers-ai" : "none", ready });
}

export async function POST(req: Request) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;

  if (!accountId || !token) {
    return NextResponse.json(
      { ok: false, error: "Premium voice not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.", ready: false },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as TtsBody;
  const text = (body.text || "").trim().slice(0, 900);
  if (!text) return NextResponse.json({ ok: false, error: "No text provided" }, { status: 400 });

  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/myshell-ai/melotts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang: body.lang === "fr" ? "french" : body.lang === "es" ? "spanish" : "english" }),
    });

    const json = (await res.json().catch(() => ({}))) as { success?: boolean; result?: { audio?: string } };
    const audio = json?.result?.audio;
    if (!res.ok || !audio) {
      return NextResponse.json({ ok: false, error: "TTS provider error", ready: true }, { status: 502 });
    }

    return NextResponse.json({ ok: true, audio, mime: "audio/mpeg", provider: "cloudflare-workers-ai" });
  } catch {
    return NextResponse.json({ ok: false, error: "TTS request failed" }, { status: 502 });
  }
}
