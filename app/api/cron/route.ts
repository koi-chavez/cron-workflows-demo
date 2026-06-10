import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * The actual scheduled work.
 *
 * In production: Vercel Cron calls this on the schedule defined in `vercel.json`.
 * In preview/staging: the workflow in `workflows/cron.ts` calls this on a
 * `sleep()` loop, because Vercel Crons don't fire in non-prod environments.
 *
 * The endpoint behaves identically either way — it's just "the thing the
 * schedule does."
 */
export async function GET(request: NextRequest) {
  // Same auth as Vercel's official cron pattern. Vercel sends
  // `Authorization: Bearer <CRON_SECRET>` automatically. The workflow sends
  // the same header.
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const timestamp = new Date().toISOString();
  const env = process.env.VERCEL_ENV ?? "local";

  // Stand-in for your real scheduled work: DB cleanup, sending digest emails,
  // refreshing a cache, etc.
  console.log(`[cron] tick at ${timestamp} (env=${env})`);

  return NextResponse.json({ ok: true, timestamp, env });
}
