import type { Transaction } from "@prisma/client";
import { randomInt } from "node:crypto";
import { prisma } from "../db";
import { bus } from "../realtime/bus";
import { toTransaction } from "../serializers";

/** Share of card authorisations that are never settled by the merchant, so their hold is released. */
export const CARD_REVERSAL_PERCENT = 10;

const BATCH_SIZE = 100;

export type Outcome = "COMPLETED" | "REVERSED";

const randomOutcome = (): Outcome =>
  randomInt(100) < CARD_REVERSAL_PERCENT ? "REVERSED" : "COMPLETED";

/**
 * Stands in for card-network clearing. A real card payment is authorised at the
 * till (PENDING, money held) and settled by the merchant one to three days
 * later. Unsettled holds expire after about a week and the money is released.
 * The demo compresses that into `delayMs`.
 *
 * Each payment changes state in its own database transaction, guarded on
 * `status = PENDING`, so running two settlement jobs at once can't settle a
 * payment twice or refund it twice.
 */
export async function settlePendingCardPayments({
  delayMs,
  now = new Date(),
  decide = randomOutcome,
}: {
  delayMs: number;
  now?: Date;
  decide?: (transaction: Transaction) => Outcome;
}) {
  const due = await prisma.transaction.findMany({
    where: {
      status: "PENDING",
      type: "CARD_PAYMENT",
      createdAt: { lte: new Date(now.getTime() - delayMs) },
    },
    include: { account: { select: { userId: true } } },
    orderBy: { createdAt: "asc" },
    take: BATCH_SIZE,
  });

  const settled = { completed: 0, reversed: 0 };
  for (const pending of due) {
    const outcome = decide(pending);
    const result = await prisma.$transaction(async (tx) => {
      const claimed = await tx.transaction.updateMany({
        where: { id: pending.id, status: "PENDING" },
        data: { status: outcome, settledAt: now },
      });
      if (claimed.count === 0) return null; // already settled elsewhere

      // Releasing the hold gives the money back. Card holds are debits
      // (negative amounts), so subtracting the amount adds it back.
      const account =
        outcome === "REVERSED"
          ? await tx.account.update({
              where: { id: pending.accountId },
              data: { balanceMinor: { decrement: pending.amountMinor } },
            })
          : await tx.account.findUniqueOrThrow({
              where: { id: pending.accountId },
            });
      const transaction = await tx.transaction.findUniqueOrThrow({
        where: { id: pending.id },
      });
      return { transaction, balance: account.balanceMinor };
    });
    if (!result) continue;

    settled[outcome === "REVERSED" ? "reversed" : "completed"] += 1;
    bus.publish(pending.account.userId, {
      type: "transaction.updated",
      transaction: toTransaction(result.transaction),
      accountBalanceMinor: result.balance,
    });
  }
  return settled;
}

/** Checks for pending card payments that are due to settle every `checkEveryMs`. */
export function startSettlement({
  delayMs,
  checkEveryMs,
}: {
  delayMs: number;
  checkEveryMs: number;
}) {
  const timer = setInterval(() => {
    settlePendingCardPayments({ delayMs }).catch((err) =>
      console.error("[settlement]", err),
    );
  }, checkEveryMs);
  timer.unref();
  return () => clearInterval(timer);
}
