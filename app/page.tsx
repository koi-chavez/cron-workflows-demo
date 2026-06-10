export default function Home() {
  const env = process.env.VERCEL_ENV ?? "local";

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        maxWidth: 720,
        margin: "4rem auto",
        padding: "0 1.5rem",
        lineHeight: 1.55,
      }}
    >
      <h1>Cron in preview/staging, via Workflows</h1>
      <p>
        Vercel Cron Jobs only fire in production. This project replicates the
        same recurring behavior in non-prod environments by wrapping the
        cron endpoint in a Vercel Workflow that calls it on a{" "}
        <code>sleep()</code> loop.
      </p>

      <p>
        Current environment: <strong>{env}</strong>
      </p>

      <h2>The pattern</h2>
      <ul>
        <li>
          <code>vercel.json</code> defines the real cron → it fires{" "}
          <code>/api/cron</code> on schedule in <strong>production only</strong>.
        </li>
        <li>
          <code>/api/cron</code> does the actual work. Same code, both
          environments.
        </li>
        <li>
          <code>workflows/cron.ts</code> is a workflow that calls{" "}
          <code>/api/cron</code> in a <code>while (true)</code> loop with{" "}
          <code>sleep(&apos;1m&apos;)</code>.
        </li>
        <li>
          <code>/api/start-workflow</code> kicks off the workflow once per
          deploy. Wire it to a Vercel <strong>Deployment Succeeded</strong>{" "}
          webhook so previews self-bootstrap. In production it no-ops.
        </li>
      </ul>

      <h2>Trigger it manually</h2>
      <p>
        <a href="/api/start-workflow">
          <code>/api/start-workflow</code>
        </a>{" "}
        (GET works too — handy for demos)
      </p>

      <h2>Watch it tick</h2>
      <p>
        Vercel dashboard → <strong>Observability → Workflows</strong> shows the
        run, each <code>fetch</code> step, the sleep, and the resume.
      </p>
    </main>
  );
}
