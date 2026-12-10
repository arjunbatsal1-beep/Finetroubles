import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { donationsAndGifts, notifications, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  recipientId: z.string().trim().min(1),
  kind: z.enum(["donation", "gift_card"]).default("gift_card"),
  amountUsd: z.number().min(1).max(5000),
  note: z.string().trim().max(200).optional().default(""),
});

export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Enter a valid recipient and amount." }, { status: 400 });
    }

    const recipientRows = await db
      .select({ id: users.id, displayName: users.displayName })
      .from(users)
      .where(eq(users.id, parsed.data.recipientId))
      .limit(1);

    const recipient = recipientRows[0];
    if (!recipient) {
      return NextResponse.json({ ok: false, error: "Recipient not found." }, { status: 404 });
    }

    const amountCents = Math.round(parsed.data.amountUsd * 100);
    const [created] = await db
      .insert(donationsAndGifts)
      .values({
        senderId: viewer.id,
        recipientId: recipient.id,
        kind: parsed.data.kind,
        amountCents,
        note: parsed.data.note,
      })
      .returning();

    await db.insert(notifications).values({
      userId: recipient.id,
      actorId: viewer.id,
      kind: "gift",
      message: `${viewer.displayName} sent you a $${parsed.data.amountUsd} ${parsed.data.kind === "gift_card" ? "gift card" : "donation"}.`,
    });

    return NextResponse.json(
      {
        ok: true,
        gift: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          senderName: viewer.displayName,
          recipientName: recipient.displayName,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/gifts error:", err);
    return NextResponse.json({ ok: false, error: "Could not send gift." }, { status: 500 });
  }
}
