import { Worker, connection } from "../queue";
import { prisma } from "@nailbook/db";

type StaleStatus = "DRAFT" | "PENDING_PAYMENT";

/**
 * Cancel appointments stuck in `status` since before `olderThan`, one at a time,
 * writing an AppointmentEvent for each (every status change is event-logged).
 * Returns how many were cancelled.
 */
async function cancelStale(
  status: StaleStatus,
  olderThan: Date,
  reason: string
): Promise<number> {
  const stale = await prisma.appointment.findMany({
    where: { status, createdAt: { lt: olderThan } },
    select: { id: true },
  });

  let cancelled = 0;
  for (const { id } of stale) {
    await prisma.$transaction(async (tx) => {
      // Re-check the status inside the transaction: a payment webhook may have
      // confirmed the booking since the query above.
      const updated = await tx.appointment.updateMany({
        where: { id, status },
        data: { status: "CANCELLED" },
      });
      if (updated.count === 0) return;

      await tx.appointmentEvent.create({
        data: {
          appointmentId: id,
          type: "cancel",
          actorType: "system",
          metadata: { reason, previousStatus: status },
        },
      });
      cancelled++;
    });
  }
  return cancelled;
}

export function startCleanupWorker() {
  const worker = new Worker(
    "cleanup",
    async () => {
      // Mark expired drafts — never delete per architecture.md
      const expireBefore = new Date(Date.now() - 30 * 60 * 1000); // 30 min
      const expiredDrafts = await cancelStale("DRAFT", expireBefore, "draft_expired");

      if (expiredDrafts > 0) {
        console.log(`Marked ${expiredDrafts} expired drafts as cancelled`);
      }

      // Mark expired PENDING_PAYMENT appointments
      const paymentExpireBefore = new Date(Date.now() - 60 * 60 * 1000); // 1 hour
      const expiredPayments = await cancelStale(
        "PENDING_PAYMENT",
        paymentExpireBefore,
        "payment_expired"
      );

      if (expiredPayments > 0) {
        console.log(
          `Marked ${expiredPayments} expired pending payments as cancelled`
        );
      }
    },
    {
      connection,
    }
  );

  worker.on("failed", (job, err) => {
    console.error(`Cleanup job ${job?.id} failed:`, err.message);
  });

  return worker;
}
