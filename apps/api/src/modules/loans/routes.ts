import { Router } from "express";
import { z } from "zod";
import { currentUserId } from "../../auth/session";
import { prisma } from "../../db";
import { AppError } from "../../lib/error";
import { bus } from "../../realtime/bus";
import { toLoan, toTransaction } from "../../serializers";

export const loansRouter = Router();

loansRouter.get("/", async (req, res) => {
  const loans = await prisma.loan.findMany({
    where: { userId: currentUserId(req) },
    include: { instalments: true },
    orderBy: { startDate: "desc" },
  });
  res.json({ loans: loans.map((l) => toLoan(l)) });
});

loansRouter.get("/:id", async (req, res) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
  const loan = await prisma.loan.findFirst({
    where: { id, userId: currentUserId(req) },
    include: { instalments: true },
  });
  if (!loan) throw new AppError(404, "LOAN_NOT_FOUND", "Loan not found");
  res.json({ loan: toLoan(loan, true) });
});

/** Pays the next unpaid instalment from one of the customer's accounts. */
loansRouter.post("/:id/repayments", async (req, res) => {
  const userId = currentUserId(req);
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
  const { fromAccountId } = z
    .object({ fromAccountId: z.string().uuid() })
    .parse(req.body);

  const result = await prisma.$transaction(async (tx) => {
    const loan = await tx.loan.findFirst({ where: { id, userId } });
    if (!loan) throw new AppError(404, "LOAN_NOT_FOUND", "Loan not found");
    if (loan.status === "SETTLED")
      throw new AppError(
        422,
        "LOAN_SETTLED",
        "This loan is already fully repaid",
      );

    const account = await tx.account.findFirst({
      where: { id: fromAccountId, userId },
    });
    if (!account)
      throw new AppError(404, "ACCOUNT_NOT_FOUND", "Account not found");
    if (account.currency !== loan.currency) {
      throw new AppError(
        422,
        "CURRENCY_MISMATCH",
        `Repay this loan from a ${loan.currency} account`,
      );
    }

    const instalment = await tx.loanInstalment.findFirst({
      where: { loanId: loan.id, paidAt: null },
      orderBy: { number: "asc" },
    });
    if (!instalment)
      throw new AppError(
        422,
        "LOAN_SETTLED",
        "This loan is already fully repaid",
      );

    // Mark paid first, guarded on paidAt = null, so two concurrent repayments
    // can't both pay the same instalment.
    const marked = await tx.loanInstalment.updateMany({
      where: { id: instalment.id, paidAt: null },
      data: { paidAt: new Date() },
    });
    if (marked.count === 0)
      throw new AppError(409, "ALREADY_PAID", "This instalment was just paid");

    const debited = await tx.account.updateMany({
      where: { id: account.id, balanceMinor: { gte: instalment.totalMinor } },
      data: { balanceMinor: { decrement: instalment.totalMinor } },
    });
    if (debited.count === 0)
      throw new AppError(422, "INSUFFICIENT_FUNDS", "Insufficient funds");

    const outstandingMinor = loan.outstandingMinor - instalment.principalMinor;
    const remainingUnpaid = await tx.loanInstalment.count({
      where: { loanId: loan.id, paidAt: null },
    });
    await tx.loan.update({
      where: { id: loan.id },
      data: {
        outstandingMinor,
        status: remainingUnpaid === 0 ? "SETTLED" : "ACTIVE",
      },
    });

    const transaction = await tx.transaction.create({
      data: {
        accountId: account.id,
        amountMinor: -instalment.totalMinor,
        currency: account.currency,
        description: `${loan.productName} repayment ${instalment.number}/${loan.termMonths}`,
        counterparty: "Truebank Loans",
        category: "LOANS",
        type: "LOAN_REPAYMENT",
      },
    });
    const accountAfter = await tx.account.findUniqueOrThrow({
      where: { id: account.id },
    });
    const loanAfter = await tx.loan.findUniqueOrThrow({
      where: { id: loan.id },
      include: { instalments: true },
    });
    return { transaction, balance: accountAfter.balanceMinor, loan: loanAfter };
  });

  bus.publish(userId, {
    type: "transaction.created",
    transaction: toTransaction(result.transaction),
    accountBalanceMinor: result.balance,
  });
  res.status(201).json({ loan: toLoan(result.loan, true) });
});
