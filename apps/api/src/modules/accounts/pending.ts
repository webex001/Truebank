import { prisma } from "../../db";

/** Signed total of each account's pending transactions, for one user. Accounts with none are absent. */
export async function pendingByAccount(
  userId: string,
): Promise<Map<string, number>> {
  const rows = await prisma.transaction.groupBy({
    by: ["accountId"],
    where: { account: { userId }, status: "PENDING" },
    _sum: { amountMinor: true },
  });
  return new Map(rows.map((r) => [r.accountId, r._sum.amountMinor ?? 0]));
}
