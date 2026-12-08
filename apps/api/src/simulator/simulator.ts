import { randomInt } from "node:crypto";
import { prisma } from "../db";
import { bus } from "../realtime/bus";
import { toTransaction } from "../serializers";
import { MERCHANTS } from "./merchants";

/**
 * Stands in for a card network: every interval it authorises a realistic card
 * payment on a random current account, so the dashboard visibly updates in
 * real time during a demo.
 *
 * As with a real card, the payment starts PENDING: the money is held (taken off
 * the available balance) straight away, and the settlement job later completes
 * or reverses it (see settlement.ts).
 */
export async function simulateCardPayment() {
  const count = await prisma.account.count({ where: { type: "CURRENT" } });
  if (count === 0) return;
  const account = await prisma.account.findFirst({
    where: { type: "CURRENT" },
    skip: randomInt(count),
  });
  if (!account) return;

  const merchant = MERCHANTS[randomInt(MERCHANTS.length)]!;
  const amountMinor = randomInt(merchant.min * 100, merchant.max * 100 + 1);

  const result = await prisma.$transaction(async (tx) => {
    const debited = await tx.account.updateMany({
      where: { id: account.id, balanceMinor: { gte: amountMinor } },
      data: { balanceMinor: { decrement: amountMinor } },
    });
    if (debited.count === 0) return null; // card declined: insufficient funds
    const transaction = await tx.transaction.create({
      data: {
        accountId: account.id,
        amountMinor: -amountMinor,
        currency: account.currency,
        description: `Card payment, ${merchant.name}`,
        counterparty: merchant.name,
        category: merchant.category,
        type: "CARD_PAYMENT",
        status: "PENDING",
      },
    });
    const after = await tx.account.findUniqueOrThrow({
      where: { id: account.id },
    });
    return { transaction, balance: after.balanceMinor };
  });

  if (result) {
    bus.publish(account.userId, {
      type: "transaction.created",
      transaction: toTransaction(result.transaction),
      accountBalanceMinor: result.balance,
    });
  }
}

export function startSimulator(intervalMs: number) {
  const timer = setInterval(() => {
    simulateCardPayment().catch((err) => console.error("[simulator]", err));
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
