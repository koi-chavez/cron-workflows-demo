import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { start } from "workflow/api";
import { cronWorkflow } from "@/workflows/cron";

/**
 * Bridge route that boots the cron workflow on preview/staging deployments.
 *
 * Wire this up as a Vercel Webhook (Settings → Webhooks) listening to
 * `deployment.succeeded`. After every preview deploy, Vercel POSTs here and we
 * kick off the workflow once, which then self-schedules via sleep().
 *
 * In production we no-op: the real Vercel Cron Job (vercel.json) handles
 * scheduling, so the workflow isn't needed.
 */
export async function POST(request: NextRequest) {
  const env = process.env.VERCEL_ENV ?? "development";

  // Prod uses the real cron. Don't start the workflow there.
  if (env === "production") {
    return NextResponse.json({
      skipped: true,
      reason: "production uses vercel.json cron, no workflow needed",
    });
  }

  // Try to use the URL from Vercel's deployment webhook payload, falling back
  // to VERCEL_URL (this deployment's URL) or the request origin (local dev).
  let baseUrl: string | undefined;
  try {
    const body = (await request.json()) as {
      payload?: { deployment?: { url?: string } };
    };
    if (body?.payload?.deployment?.url) {
      baseUrl = `https://${body.payload.deployment.url}`;
    }
  } catch {
    // No JSON body (e.g. a manual GET) — that's fine.
  }

  baseUrl ??= process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : new URL(request.url).origin;

  const run = await start(cronWorkflow, [baseUrl]);

  return NextResponse.json({
    started: true,
    env,
    baseUrl,
    runId: run.runId,
  });
}

// GET is wired up so you can also kick it off from a browser during a demo.
export async function GET(request: NextRequest) {
  return POST(request);
}
