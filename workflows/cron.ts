import { sleep } from "workflow";

/**
 * A "pseudo-cron" workflow that replicates Vercel Cron behavior in
 * preview/staging environments, where real Cron Jobs don't run.
 *
 * It loops forever, calling the same `/api/cron` endpoint that Vercel's real
 * cron would hit in production, then sleeps for the interval. The workflow
 * consumes no compute while sleeping and resumes automatically.
 *
 * Every tick, sleep, and resume is visible in the Vercel dashboard under
 * Observability → Workflows.
 */
export async function cronWorkflow(baseUrl: string) {
  "use workflow";

  while (true) {
    await invokeCron(baseUrl);
    await sleep("1m");
  }
}

async function invokeCron(baseUrl: string) {
  "use step";

  const cronSecret = process.env.CRON_SECRET;
  const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

  const url = new URL(`${baseUrl}/api/cron`);
  // Add the bypass query param so we get past Vercel Deployment Protection
  // when calling a protected preview. Harmless if protection is off.
  if (bypassSecret) {
    url.searchParams.set("x-vercel-protection-bypass", bypassSecret);
    url.searchParams.set("x-vercel-set-bypass-cookie", "true");
  }

  const headers: Record<string, string> = {};
  if (cronSecret) headers.Authorization = `Bearer ${cronSecret}`;
  if (bypassSecret) headers["x-vercel-protection-bypass"] = bypassSecret;

  const res = await fetch(url, { headers });

  if (!res.ok) {
    // Steps retry automatically on thrown errors.
    throw new Error(`cron endpoint returned ${res.status}`);
  }

  return res.json();
}
