import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  ensureMarketplaceSpaces,
  getMarketplaceAdminData,
  requestSpaceRent,
} from "@/lib/marketplace-admin";

export const dynamic = "force-dynamic";

/** Payment methods + rentable spaces for the marketplace page and admin panel. */
export async function GET() {
  try {
    await ensureMarketplaceSpaces();
    const data = await getMarketplaceAdminData();
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    console.error("GET /api/marketplace/spaces error:", err);
    return NextResponse.json({ ok: false, error: "Could not load payment methods." }, { status: 500 });
  }
}

const rentSchema = z.object({
  spaceId: z.string().trim().min(1),
  paymentMethod: z.string().trim().min(1),
  months: z.number().int().min(1).max(12).default(1),
});

/** Member asks to rent a space -> creates a rent request + admin notifications. */
export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }

    const parsed = rentSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Choose a space and a payment method." },
        { status: 400 }
      );
    }

    const request = await requestSpaceRent({
      spaceId: parsed.data.spaceId,
      requesterId: viewer.id,
      requesterName: viewer.displayName,
      paymentMethod: parsed.data.paymentMethod,
      months: parsed.data.months,
    });

    return NextResponse.json({ ok: true, request }, { status: 201 });
  } catch (err) {
    console.error("POST /api/marketplace/spaces error:", err);
    return NextResponse.json({ ok: false, error: "Could not send the rent request." }, { status: 500 });
  }
}
