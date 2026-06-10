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

  const url = `${baseUrl}/api/cron`;
  const cronSecret = process.env.CRON_SECRET;

  const res = await fetch(url, {
    headers: cronSecret ? { Authorization: `Bearer ${cronSecret}` } : {},
  });

  if (!res.ok) {
    // Steps retry automatically on thrown errors.
    throw new Error(`cron endpoint returned ${res.status}`);
  }

  return res.json();
}
