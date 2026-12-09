export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");

    // Redis is optional in code, so a production deploy without it runs with
    // no rate limiting and schedules no reminders. Say so loudly.
    if (process.env.VERCEL_ENV === "production") {
      const missing: string[] = [];
      if (!process.env.REDIS_URL || !process.env.REDIS_TOKEN) {
        missing.push("REDIS_URL/REDIS_TOKEN (no rate limiting, no availability cache)");
      }
      if (!process.env.QUEUE_REDIS_URL) {
        missing.push("QUEUE_REDIS_URL (no reminders or follow-ups scheduled)");
      }
      if (missing.length > 0) {
        const message = `[boot] Production is running without ${missing.join(" and ")}`;
        console.error(message);
        const Sentry = await import("@sentry/nextjs");
        Sentry.captureMessage(message, "error");
      }
    }
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = async (
  err: { digest: string } & Error,
  request: {
    path: string;
    method: string;
    headers: { [key: string]: string };
  },
  context: { routerKind: string; routePath: string; routeType: string; renderSource: string }
) => {
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureException(err, {
    extra: {
      path: request.path,
      method: request.method,
      routerKind: context.routerKind,
      routePath: context.routePath,
    },
  });
};
