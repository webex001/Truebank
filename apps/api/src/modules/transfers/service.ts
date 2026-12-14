import { Prisma } from "@prisma/client";
import { prisma } from "../../db";
import { AppError } from "../../lib/error";
import { bus } from "../../realtime/bus";
import { toTransaction } from "../../serializers";

export const MAX_TRANSFER_MINOR = 25_000_00;

export interface TransferInput {
  fromAccountId: string;
  recipientEmail: string;
  amountMinor: number;
  reference: string;
  idempotencyKey: string;
}

/**
 * Moves money between two customers' accounts.
 *
 * Correctness guarantees:
 *  - Atomic: the debit, the credit, the transfer record and both ledger
 *    entries are written in one database transaction (all or nothing).
 *  - No overdrafts under concurrency: the debit is a conditional UPDATE
 *    (`WHERE balance >= amount`), so two simultaneous transfers can't both
 *    spend the same money. A CHECK constraint (balance >= 0) backs this up.
 *  - Idempotent: replaying the same idempotencyKey returns the original
 *    transfer instead of sending the money again. Reusing a key for a
 *    *different* payment is refused (409), rather than answered with the
 *    original payment, which the client would take as success.
 */
export async function createTransfer(userId: string, input: TransferInput) {
  const existing = await findByIdempotencyKey(userId, input);
  if (existing) return { transfer: existing, replayed: true };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const from = await tx.account.findFirst({
        where: { id: input.fromAccountId, userId },
      });
      if (!from)
        throw new AppError(404, "ACCOUNT_NOT_FOUND", "Account not found");

      const recipient = await tx.user.findUnique({
        where: { email: input.recipientEmail },
      });
      if (!recipient)
        throw new AppError(
          404,
          "RECIPIENT_NOT_FOUND",
          "No Truebank customer has that email",
        );
      if (recipient.id === userId)
        throw new AppError(
          400,
          "SELF_TRANSFER",
          "You cannot send money to yourself",
        );

      const to = await tx.account.findFirst({
        where: { userId: recipient.id, currency: from.currency },
        orderBy: [{ type: "asc" }, { createdAt: "asc" }], // prefer their CURRENT account
      });
      if (!to) {
        throw new AppError(
          422,
          "RECIPIENT_CURRENCY_UNSUPPORTED",
          `The recipient does not have a ${from.currency} account`,
        );
      }

      const debited = await tx.account.updateMany({
        where: { id: from.id, balanceMinor: { gte: input.amountMinor } },
        data: { balanceMinor: { decrement: input.amountMinor } },
      });
      if (debited.count === 0)
        throw new AppError(422, "INSUFFICIENT_FUNDS", "Insufficient funds");

      const credited = await tx.account.update({
        where: { id: to.id },
        data: { balanceMinor: { increment: input.amountMinor } },
      });

      const sender = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const transfer = await tx.transfer.create({
        data: {
          fromAccountId: from.id,
          toAccountId: to.id,
          amountMinor: input.amountMinor,
          currency: from.currency,
          reference: input.reference,
          idempotencyKey: input.idempotencyKey,
        },
      });
      const debit = await tx.transaction.create({
        data: {
          accountId: from.id,
          amountMinor: -input.amountMinor,
          currency: from.currency,
          description: input.reference || `Payment to ${maskedName(recipient)}`,
          // The payer only ever sees the payee's last initial, as in the
          // Confirmation of Payee lookup.
          counterparty: maskedName(recipient),
          category: "TRANSFERS",
          type: "TRANSFER_OUT",
          transferId: transfer.id,
        },
      });
      const credit = await tx.transaction.create({
        data: {
          accountId: to.id,
          amountMinor: input.amountMinor,
          currency: from.currency,
          description:
            input.reference ||
            `Payment from ${sender.firstName} ${sender.lastName}`,
          counterparty: `${sender.firstName} ${sender.lastName}`,
          category: "TRANSFERS",
          type: "TRANSFER_IN",
          transferId: transfer.id,
        },
      });
      const fromAfter = await tx.account.findUniqueOrThrow({
        where: { id: from.id },
      });

      return {
        transfer,
        recipient,
        fromBalanceMinor: fromAfter.balanceMinor,
        toBalanceMinor: credited.balanceMinor,
        debit,
        credit,
      };
    });

    // Publish only after the commit succeeded.
    bus.publish(userId, {
      type: "transaction.created",
      transaction: toTransaction(result.debit),
      accountBalanceMinor: result.fromBalanceMinor,
    });
    bus.publish(result.recipient.id, {
      type: "transaction.created",
      transaction: toTransaction(result.credit),
      accountBalanceMinor: result.toBalanceMinor,
    });

    return {
      transfer: toTransferResponse(
        result.transfer,
        result.recipient,
        result.fromBalanceMinor,
      ),
      replayed: false,
    };
  } catch (err) {
    // Two identical requests raced past the first idempotency check:
    // the unique constraint rejected the second one, so return the first.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const winner = await findByIdempotencyKey(userId, input);
      if (winner) return { transfer: winner, replayed: true };
    }
    throw err;
  }
}

async function findByIdempotencyKey(userId: string, input: TransferInput) {
  const t = await prisma.transfer.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { fromAccount: true, toAccount: { include: { user: true } } },
  });
  if (!t) return null;
  const samePayment =
    t.fromAccount.userId === userId &&
    t.fromAccountId === input.fromAccountId &&
    t.toAccount.user.email === input.recipientEmail &&
    t.amountMinor === input.amountMinor &&
    t.reference === input.reference;
  if (!samePayment) {
    throw new AppError(
      409,
      "IDEMPOTENCY_KEY_REUSED",
      "This idempotency key has already been used",
    );
  }
  return toTransferResponse(t, t.toAccount.user, t.fromAccount.balanceMinor);
}

/** "Bob Smith" -> "Bob S.": what a payer may see of a payee. */
function maskedName(u: { firstName: string; lastName: string }) {
  return `${u.firstName} ${u.lastName.charAt(0)}.`;
}

function toTransferResponse(
  t: {
    id: string;
    amountMinor: number;
    currency: string;
    reference: string;
    createdAt: Date;
  },
  recipient: { firstName: string; lastName: string },
  fromBalanceMinor: number,
) {
  return {
    id: t.id,
    amountMinor: t.amountMinor,
    currency: t.currency,
    reference: t.reference,
    recipientName: maskedName(recipient),
    fromBalanceMinor,
    createdAt: t.createdAt.toISOString(),
  };
}
