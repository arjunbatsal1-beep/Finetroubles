import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { groupMembers, groups } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const schema = z.object({ groupId: z.string().trim().min(1) });

export async function POST(req: Request) {
  try {
    const viewer = await getCurrentUser();
    if (!viewer) {
      return NextResponse.json({ ok: false, error: "Please sign in first." }, { status: 401 });
    }
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "groupId required." }, { status: 400 });
    }
    const { groupId } = parsed.data;

    const result = await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(groupMembers)
        .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, viewer.id)))
        .limit(1);

      let isJoined = false;
      if (existing.length > 0) {
        await tx
          .delete(groupMembers)
          .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, viewer.id)));
      } else {
        await tx
          .insert(groupMembers)
          .values({ groupId, userId: viewer.id })
          .onConflictDoNothing();
        isJoined = true;
      }

      const countRes = await tx
        .select({ count: sql<number>`COUNT(*)::int` })
        .from(groupMembers)
        .where(eq(groupMembers.groupId, groupId));
      const membersCount = countRes[0]?.count ?? 0;

      await tx.update(groups).set({ membersCount }).where(eq(groups.id, groupId));
      return { isJoined, membersCount };
    });

    return NextResponse.json({ ok: true, groupId, ...result });
  } catch (err) {
    console.error("POST /api/groups/toggle error:", err);
    return NextResponse.json({ ok: false, error: "Could not update group." }, { status: 500 });
  }
}
