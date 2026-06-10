# Cron in preview/staging, via Vercel Workflows

Vercel Cron Jobs only run in **production**. This project shows a clean pattern
for getting the same recurring behavior in **preview and staging** deployments,
using Vercel Workflows + `sleep()`.

The shape:

```
                    ┌────────────────────────────────────┐
production:         │  vercel.json → /api/cron (cron)    │
                    └────────────────────────────────────┘

                    ┌────────────────────────────────────┐
preview/staging:    │  Deploy webhook → /api/start-workflow
                    │           ↓
                    │  workflow → fetch /api/cron → sleep(1m) → repeat
                    └────────────────────────────────────┘
```

`/api/cron` is the same endpoint in both cases. The workflow doesn't replace
your cron logic — it just calls it on a loop in environments where Vercel Cron
can't.

## Files

| File | Purpose |
| --- | --- |
| `vercel.json` | Defines the real Vercel Cron Job (prod only) |
| `app/api/cron/route.ts` | The scheduled work. Auth'd with `CRON_SECRET`. |
| `workflows/cron.ts` | Workflow: `while (true) { fetch('/api/cron'); sleep('1m') }` |
| `app/api/start-workflow/route.ts` | Boots the workflow once per deploy. No-ops in prod. |
| `next.config.ts` | Wrapped with `withWorkflow()` |

## Setup

```bash
npm install
npm run dev
```

Set `CRON_SECRET` locally (and on Vercel) to a random string. Optional for the
demo but matches how real cron jobs are secured:

```bash
echo 'CRON_SECRET=your-secret-here' >> .env.local
```

Trigger it locally:

```bash
curl -X POST http://localhost:3000/api/start-workflow
# or open http://localhost:3000/api/start-workflow in a browser
```

Inspect runs locally:

```bash
npx workflow web
```

## Deploying to Vercel

1. Push this repo to GitHub and import it into Vercel.
2. Add `CRON_SECRET` as an environment variable (Production, Preview, Development).
3. **For production**, you're done — `vercel.json` declares the cron, which
   runs on the schedule. Nothing else to do.
4. **For previews**, set up a Vercel Webhook so the workflow auto-starts on
   every deploy:
   - Vercel dashboard → Team Settings → Webhooks → **Create**
   - Event: **Deployment Succeeded**
   - Scope: this project
   - Endpoint URL: pick a stable URL (e.g. your staging domain or the
     production URL of this project) →
     `https://<your-domain>/api/start-workflow`
   - `/api/start-workflow` reads the deployment URL from the webhook payload
     and starts a workflow targeted at that specific preview deployment.

> The webhook endpoint must be on a stable URL because preview URLs change per
> commit. Pointing it at your prod deployment is fine — the route is env-aware
> and figures out the right preview URL from the webhook payload before
> kicking off the workflow.

## Cleaning up

Each preview deployment that gets a webhook starts its own workflow run that
loops forever. To stop one, go to **Observability → Workflows** in the
dashboard and cancel the run. Or just let it sit — `sleep()` is free while
suspended.

## What you'll see in the dashboard

Open **Observability → Workflows** → click into the run. You'll see:

- The `invokeCron` step executing (with the `fetch` call to `/api/cron`)
- A `sleep` segment visualizing the 1-minute pause
- The next `invokeCron` resuming automatically
- The whole sequence repeating

This is the live demo: same screen shows what a "cron" looks like running in
an environment where Vercel Cron Jobs themselves can't run.
