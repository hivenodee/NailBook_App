import { prisma as basePrisma } from "@nailbook/db";

// Neon closes idle connections. The worker can sit idle for minutes between
// jobs, so the first query after a quiet spell can fail with "Server has closed
// the connection" (P1017) or "Can't reach database server" (P1001). Prisma
// reconnects on the next query, so retry those errors instead of failing the job.

const RETRY_DELAYS_MS = [200, 1000];

function isConnectionDrop(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  if (code === "P1017" || code === "P1001") return true;
  const message = (err as { message?: unknown }).message;
  return (
    typeof message === "string" &&
    /Server has closed the connection|Can't reach database server|Connection terminated|ECONNRESET/i.test(
      message
    )
  );
}

export const prisma = basePrisma.$extends({
  query: {
    async $allOperations({ args, query }) {
      for (let attempt = 0; ; attempt++) {
        try {
          return await query(args);
        } catch (err) {
          if (attempt >= RETRY_DELAYS_MS.length || !isConnectionDrop(err)) throw err;
          console.warn(
            `[db] Connection dropped, retrying (${attempt + 1}/${RETRY_DELAYS_MS.length})`
          );
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
        }
      }
    },
  },
});
