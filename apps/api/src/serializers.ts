import type {
  Account,
  Loan,
  LoanInstalment,
  Transaction,
  User,
} from "@prisma/client";

// Shapes returned by the API. These match apps/api/openapi.yaml, which is the
// contract the frontend's types are generated from.

export const toUser = (u: User) => ({
  id: u.id,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
});

/**
 * `balanceMinor` is the available balance (what can be spent: pending card
 * holds are already taken off). `pendingMinor` is the signed total of those
 * holds, so the settled balance is `balanceMinor - pendingMinor`.
 */
export const toAccount = (a: Account, pendingMinor = 0) => ({
  id: a.id,
  name: a.name,
  type: a.type,
  currency: a.currency,
  sortCode: a.sortCode,
  accountNumber: a.accountNumber,
  balanceMinor: a.balanceMinor,
  pendingMinor,
  settledBalanceMinor: a.balanceMinor - pendingMinor,
});

export const toTransaction = (t: Transaction) => ({
  id: t.id,
  accountId: t.accountId,
  amountMinor: t.amountMinor,
  currency: t.currency,
  description: t.description,
  counterparty: t.counterparty,
  category: t.category,
  type: t.type,
  status: t.status,
  settledAt: t.settledAt?.toISOString() ?? null,
  createdAt: t.createdAt.toISOString(),
});
export type ApiTransaction = ReturnType<typeof toTransaction>;

export type InstalmentStatus = "PAID" | "DUE" | "OVERDUE" | "UPCOMING";

/** Status is derived, not stored, so it can never drift out of date. */
export function instalmentStatus(
  inst: LoanInstalment,
  firstUnpaidNumber: number | undefined,
  now = new Date(),
): InstalmentStatus {
  if (inst.paidAt) return "PAID";
  if (inst.dueDate < now) return "OVERDUE";
  if (inst.number === firstUnpaidNumber) return "DUE";
  return "UPCOMING";
}

export const toInstalment = (
  inst: LoanInstalment,
  firstUnpaidNumber: number | undefined,
) => ({
  id: inst.id,
  number: inst.number,
  dueDate: inst.dueDate.toISOString(),
  principalMinor: inst.principalMinor,
  interestMinor: inst.interestMinor,
  totalMinor: inst.totalMinor,
  paidAt: inst.paidAt?.toISOString() ?? null,
  status: instalmentStatus(inst, firstUnpaidNumber),
});

export function toLoan(
  loan: Loan & { instalments: LoanInstalment[] },
  includeSchedule = false,
) {
  const sorted = [...loan.instalments].sort((a, b) => a.number - b.number);
  const firstUnpaid = sorted.find((i) => !i.paidAt);
  const schedule = sorted.map((i) => toInstalment(i, firstUnpaid?.number));
  return {
    id: loan.id,
    productName: loan.productName,
    currency: loan.currency,
    principalMinor: loan.principalMinor,
    outstandingMinor: loan.outstandingMinor,
    aprBps: loan.aprBps,
    termMonths: loan.termMonths,
    monthlyPaymentMinor: loan.monthlyPaymentMinor,
    startDate: loan.startDate.toISOString(),
    status: loan.status,
    paidInstalments: sorted.filter((i) => i.paidAt).length,
    nextInstalment: schedule.find((i) => i.status !== "PAID") ?? null,
    ...(includeSchedule ? { instalments: schedule } : {}),
  };
}
