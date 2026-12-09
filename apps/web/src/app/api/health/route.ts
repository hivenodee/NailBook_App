import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getRedis } from "@/lib/redis";
import { queueRedisStatus } from "@/lib/schedule-jobs";

export const dynamic = "force-dynamic";

type CheckState = "ok" | "not_configured" | "error";

// Upstash REST Redis: rate limiting and the availability cache.
async function cacheStatus(): Promise<CheckState> {
  if (!process.env.REDIS_URL || !process.env.REDIS_TOKEN) return "not_configured";
  try {
    const pong = await Promise.race([
      getRedis().ping(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    return pong === "PONG" ? "ok" : "error";
  } catch {
    return "error";
  }
}

export async function GET() {
  const checks: Record<string, CheckState> = {};

  // Database connectivity
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = "ok";
  } catch {
    checks.database = "error";
  }

  // Without the cache Redis there is no rate limiting; without the queue Redis
  // no reminders or follow-ups are scheduled. Both are reported, but only a
  // database failure returns 503: the site still serves bookings without Redis.
  [checks.cache, checks.queue] = await Promise.all([cacheStatus(), queueRedisStatus()]);

  const allOk = Object.values(checks).every((v) => v === "ok");

  return NextResponse.json(
    {
      status: allOk ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      checks,
    },
    { status: checks.database === "ok" ? 200 : 503 },
  );
}
