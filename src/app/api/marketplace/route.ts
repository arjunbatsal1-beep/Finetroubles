import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { marketplaceListings, storefrontSubscriptions, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const createListingSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().min(5).max(300),
  priceUsd: z.number().min(1).max(20000),
  category: z.string().trim().min(2).max(40).default("Handmade"),
  imageUrl: z.string().trim().default("/images/post-studio.jpg"),
});

const subscriptionSchema = z.object({
  action: z.enum(["activate", "cancel"]),
});

export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = createListingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Check listing details." },
        { status: 400 }
      );
    }

    const safeImg = parsed.data.imageUrl.startsWith("/images/")
      ? parsed.data.imageUrl
      : "/images/post-studio.jpg";

    const [created] = await db
      .insert(marketplaceListings)
      .values({
        id: `lst-${crypto.randomUUID().slice(0, 8)}`,
        sellerId: viewer.id,
        title: parsed.data.title,
        description: parsed.data.description,
        priceCents: Math.round(parsed.data.priceUsd * 100),
        category: parsed.data.category,
        imageUrl: safeImg,
      })
      .returning();

    return NextResponse.json(
      {
        ok: true,
        listing: {
          ...created,
          createdAt: created.createdAt.toISOString(),
          seller: viewer,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/marketplace error:", err);
    return NextResponse.json({ ok: false, error: "Could not save listing." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    const parsed = subscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid subscription action." }, { status: 400 });
    }

    const renewsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const status = parsed.data.action === "activate" ? "active" : "cancelled";

    await db
      .insert(storefrontSubscriptions)
      .values({
        userId: viewer.id,
        planName: "Verified Space",
        monthlyPriceCents: 3200,
        status,
        renewsAt,
      })
      .onConflictDoUpdate({
        target: storefrontSubscriptions.userId,
        set: { status, renewsAt },
      });

    await db
      .update(users)
      .set({
        hasStorefront: status === "active",
        isVerified: status === "active" ? true : viewer.isVerified,
      })
      .where(eq(users.id, viewer.id));

    return NextResponse.json({
      ok: true,
      subscription: {
        status,
        planName: "Verified Space",
        monthlyPriceCents: 3200,
        renewsAt: renewsAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("PATCH /api/marketplace error:", err);
    return NextResponse.json({ ok: false, error: "Could not update shop space." }, { status: 500 });
  }
}
