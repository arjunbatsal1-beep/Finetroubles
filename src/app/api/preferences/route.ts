import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({
  preferredCurrency: z.enum(["USD", "EUR", "GBP", "CAD", "INR"]).optional(),
  preferredLocale: z.enum(["en", "es", "fr", "hi"]).optional(),
  preferredTheme: z.enum(["daylight", "sand", "midnight"]).optional(),
});

export async function PATCH(req: Request) {
  try {
    const viewer = await getCurrentUser();
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "Invalid preference." }, { status: 400 });
    }

    if (viewer) {
      const updates: Partial<typeof users.$inferInsert> = {};
      if (parsed.data.preferredCurrency) updates.preferredCurrency = parsed.data.preferredCurrency;
      if (parsed.data.preferredLocale) updates.preferredLocale = parsed.data.preferredLocale;
      if (parsed.data.preferredTheme) updates.preferredTheme = parsed.data.preferredTheme;

      if (Object.keys(updates).length > 0) {
        await db.update(users).set(updates).where(eq(users.id, viewer.id));
      }
    }

    return NextResponse.json({ ok: true, ...parsed.data });
  } catch (err) {
    console.error("PATCH /api/preferences error:", err);
    return NextResponse.json({ ok: false, error: "Could not save preferences." }, { status: 500 });
  }
}
