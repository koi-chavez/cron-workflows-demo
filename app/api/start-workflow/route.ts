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
 * This route is hosted on the production deployment (a stable URL), but acts
 * as a dispatcher: it inspects the webhook payload to figure out *which*
 * deployment was just built, and only starts a workflow if that deployment
 * was a preview. Prod deploys are skipped because the real Vercel Cron Job
 * (vercel.json) handles scheduling for production.
 */
type WebhookBody = {
  type?: string;
  payload?: {
    target?: "production" | "staging" | "preview" | null;
    deployment?: {
      url?: string;
      target?: "production" | "staging" | "preview" | null;
      meta?: { githubCommitRef?: string };
    };
  };
};

export async function POST(request: NextRequest) {
  // Try to read the webhook body. Manual GETs / empty POSTs won't have one.
  let body: WebhookBody = {};
  try {
    body = (await request.json()) as WebhookBody;
  } catch {
    // No JSON body — fine, we'll fall back below.
  }

  // The deployment being notified about (NOT the receiver). For webhook
  // payloads this can live on either `payload.target` or
  // `payload.deployment.target` depending on event type.
  const deploymentTarget =
    body?.payload?.target ?? body?.payload?.deployment?.target ?? null;

  // If the webhook is telling us a *production* deploy just succeeded, skip:
  // production already runs the real Vercel Cron Job.
  if (deploymentTarget === "production") {
    return NextResponse.json({
      skipped: true,
      reason: "production deploy — vercel.json cron handles scheduling",
    });
  }

  // Figure out which deployment to point the workflow at.
  //   1. From the webhook payload (the new preview that just deployed)
  //   2. Or fall back to this deployment's own URL (for manual GETs/POSTs)
  //   3. Or the request origin (for local dev)
  const baseUrl =
    (body?.payload?.deployment?.url &&
      `https://${body.payload.deployment.url}`) ||
    (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
    new URL(request.url).origin;

  // Last-ditch guard for manual triggers: if no webhook payload told us
  // otherwise, and *this* deployment is production, refuse to start a
  // workflow that would just hammer prod.
  const receiverEnv = process.env.VERCEL_ENV ?? "development";
  const isManualTrigger = !body?.payload?.deployment?.url;
  if (isManualTrigger && receiverEnv === "production") {
    return NextResponse.json({
      skipped: true,
      reason:
        "manual trigger on production — point this route at a preview URL instead",
    });
  }

  const run = await start(cronWorkflow, [baseUrl]);

  return NextResponse.json({
    started: true,
    target: deploymentTarget ?? "manual",
    baseUrl,
    runId: run.runId,
  });
}

// GET is wired up so you can also kick it off from a browser during a demo.
export async function GET(request: NextRequest) {
  return POST(request);
}
