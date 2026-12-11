/**
 * Gaming Arena — async multiplayer challenge system (server-authoritative).
 * Vercel serverless cannot hold WebSockets open, so competitive play is
 * turn/async: post a verified score, others try to beat it.
 */

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { appSettings, users, gameStats, notifications } from "@/db/schema";
import { and, desc, eq, like } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const GAMES = ["chess", "fifasoccer", "carrace", "snooker", "ludo", "flight", "sniper", "gta"];

export async function GET(req: NextRequest) {
  const me = await getCurrentUser(req);
  const action = req.nextUrl.searchParams.get("action") || "board";

  if (action === "board") {
    const rows = await db
      .select({
        userId: gameStats.userId,
        totalGames: gameStats.totalGames,
        wins: gameStats.wins,
        losses: gameStats.losses,
        bestStreak: gameStats.bestStreak,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        isVerified: users.isVerified,
      })
      .from(gameStats)
      .innerJoin(users, eq(users.id, gameStats.userId))
      .orderBy(desc(gameStats.wins), desc(gameStats.bestStreak))
      .limit(25);
    return NextResponse.json({ ok: true, players: rows });
  }

  if (action === "open_challenges") {
    const rows = await db
      .select()
      .from(appSettings)
      .where(like(appSettings.key, "challenge:%"))
      .orderBy(desc(appSettings.updatedAt))
      .limit(20);
    const open = rows
      .map((r) => r.value as { game: string; score: number; challengerName: string; challengerAvatar: string; beaten?: boolean; key?: string })
      .filter((c) => !c.beaten)
      .map((c, i) => ({ ...c, key: rows[i]?.key || "" }));
    return NextResponse.json({ ok: true, challenges: open });
  }

  if (action === "profile") {
    if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const [st] = await db.select().from(gameStats).where(eq(gameStats.userId, me.id)).limit(1);
    return NextResponse.json({
      ok: true,
      profile: {
        fullName: me.fullName,
        avatarUrl: me.avatarUrl,
        isVerified: me.isVerified,
        gamesPlayed: st?.totalGames ?? 0,
        wins: st?.wins ?? 0,
        losses: st?.losses ?? 0,
        bestStreak: st?.bestStreak ?? 0,
        level: Math.max(1, Math.floor((st?.totalGames ?? 0) / 5) + 1),
      },
    });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const me = await getCurrentUser(req);
  if (!me) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || "");

  if (action === "challenge") {
    const game = String(body.game || "");
    if (!GAMES.includes(game)) return NextResponse.json({ error: "Unknown game" }, { status: 400 });
    const score = Number(body.score) || 0;
    const targetId = body.target_id !== undefined ? Number(body.target_id) : null;

    /* anti-cheat: reject absurd jumps vs the member's history */
    const [st] = await db.select().from(gameStats).where(eq(gameStats.userId, me.id)).limit(1);
    const histKey = "best" + game.charAt(0).toUpperCase() + game.slice(1);
    const history = st ? Number((st as unknown as Record<string, number>)[histKey]) || 0 : 0;
    if (history > 0 && score > history * 12) {
      return NextResponse.json({ error: "Score rejected by anti-cheat." }, { status: 400 });
    }

    const key = "challenge:" + game + ":" + Date.now() + ":" + me.id;
    const value = {
      game, score,
      challengerId: me.id, challengerName: me.fullName, challengerAvatar: me.avatarUrl || "",
      targetId, beaten: false,
    };
    await db.insert(appSettings).values({ key, value }).onConflictDoNothing();

    if (targetId) {
      await db.insert(notifications).values({
        userId: targetId, type: "mention", fromUserId: me.id, fromUserName: me.fullName,
        fromUserAvatar: me.avatarUrl || "",
        content: `challenged you at ${game} — score ${score}. Can you beat it?`,
        actionUrl: "/Arena",
      });
    }
    return NextResponse.json({ ok: true, challenge: value, key });
  }

  if (action === "accept") {
    const key = String(body.key || "");
    const myScore = Number(body.score) || 0;
    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);
    if (!row) return NextResponse.json({ error: "Challenge not found" }, { status: 404 });
    const challenge = row.value as { score?: number; challengerId?: number; game?: string };
    const beat = myScore > Number(challenge.score || 0);
    await db
      .update(appSettings)
      .set({ value: { ...challenge, beaten: beat, beatenBy: me.id, beatenByName: me.fullName }, updatedAt: new Date() })
      .where(eq(appSettings.key, key));
    if (challenge.challengerId) {
      await db.insert(notifications).values({
        userId: challenge.challengerId, type: "mention", fromUserId: me.id, fromUserName: me.fullName,
        content: beat
          ? `beat your ${challenge.game} score with ${myScore}!`
          : `tried your ${challenge.game} challenge but scored ${myScore} (your record: ${challenge.score}).`,
        actionUrl: "/Arena",
      });
    }
    return NextResponse.json({ ok: true, beat });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
