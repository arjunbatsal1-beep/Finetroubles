import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { messages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getFollowIntegritySnapshot } from "@/lib/follow-service";

export const dynamic = "force-dynamic";

const schema = z.object({
  receiverId: z.string().trim().min(1),
  content: z.string().trim().min(1).max(600),
  messageType: z.enum(["text", "audio_call", "video_call"]).default("text"),
});

async function buildBotReply(botId: string, prompt: string, viewerId: string): Promise<string> {
  const lower = prompt.toLowerCase();
  if (lower.includes("follow") || lower.includes("duplicate") || lower.includes("double")) {
    const snap = await getFollowIntegritySnapshot(viewerId);
    return botId === "usr-vanessa"
      ? `Great question! Tap Follow to switch to Following, and tap Following again to unfollow. Right now PostgreSQL holds ${snap.totalFollowRows} follow rows with ${snap.duplicatePairs} duplicates, and fast double-taps are locked out.`
      : `[Status] UNIQUE (follower_id, target_id) is ${snap.uniqueConstraintActive ? "ACTIVE" : "OFF"}. Total rows: ${snap.totalFollowRows}. Duplicate pairs: ${snap.duplicatePairs}.`;
  }
  if (lower.includes("shop") || lower.includes("rent") || lower.includes("space") || lower.includes("32") || lower.includes("market")) {
    return "Verified members can rent a dedicated Marketplace space for $32/month (USD default). Open the Shop tab anytime to activate or list items.";
  }
  if (lower.includes("gift") || lower.includes("donat")) {
    return "You can support any creator with a quick donation or gift card from the Gifts & Donations section on the left menu.";
  }
  return botId === "usr-vanessa"
    ? "Hi! I heard you loud and clear. I can help with the Follow button fix, your $32/month shop space, gift cards, or safety reports. What would you like to check?"
    : "[Finetroubles Bot] Message logged. All core services (Follow engine, Postgres DB, Feed, Shop, Messaging) are healthy.";
}

export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in to send messages." }, { status: 401 });
    }
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Enter a message." }, { status: 400 });
    }

    const [sent] = await db
      .insert(messages)
      .values({
        senderId: viewer.id,
        receiverId: parsed.data.receiverId,
        content: parsed.data.content,
        messageType: parsed.data.messageType,
      })
      .returning();

    const created = [
      {
        ...sent,
        createdAt: sent.createdAt.toISOString(),
      },
    ];

    if (
      (parsed.data.receiverId === "usr-vanessa" || parsed.data.receiverId === "usr-ftbot") &&
      parsed.data.messageType === "text"
    ) {
      const replyText = await buildBotReply(parsed.data.receiverId, parsed.data.content, viewer.id);
      const [reply] = await db
        .insert(messages)
        .values({
          senderId: parsed.data.receiverId,
          receiverId: viewer.id,
          content: replyText,
          messageType: "text",
        })
        .returning();
      created.push({
        ...reply,
        createdAt: reply.createdAt.toISOString(),
      });
    }

    return NextResponse.json({ ok: true, messages: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/messages error:", err);
    return NextResponse.json({ ok: false, error: "Could not send message." }, { status: 500 });
  }
}
