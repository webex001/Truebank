import { Currency } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { currentUserId } from "../../auth/session";
import { prisma } from "../../db";
import { pendingByAccount } from "../accounts/pending";

export const dashboardRouter = Router();

const DAY_MS = 24 * 60 * 60 * 1000;

dashboardRouter.get("/", async (req, res) => {
  const userId = currentUserId(req);
  const { currency } = z
    .object({ currency: z.nativeEnum(Currency).default("GBP") })
    .parse(req.query);

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * DAY_MS);
  const sixMonthsStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
  );

  const [accounts, pending, spending, recent] = await Promise.all([
    prisma.account.findMany({
      where: { userId },
      select: { id: true, currency: true, balanceMinor: true },
    }),
    pendingByAccount(userId),
    prisma.transaction.groupBy({
      by: ["category"],
      where: {
        account: { userId },
        currency,
        // A reversed payment never left the account, so it isn't spending.
        status: { not: "REVERSED" },
        amountMinor: { lt: 0 },
        category: { not: "TRANSFERS" },
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { amountMinor: true },
    }),
    prisma.transaction.findMany({
      where: {
        account: { userId },
        currency,
        status: { not: "REVERSED" },
        createdAt: { gte: sixMonthsStart },
      },
      select: { amountMinor: true, createdAt: true },
    }),
  ]);

  // Totals are per currency: adding GBP to EUR without an exchange rate would be wrong.
  const totals = Object.values(Currency)
    .map((c) => {
      const inCurrency = accounts.filter((a) => a.currency === c);
      return {
        currency: c,
        balanceMinor: inCurrency.reduce((sum, a) => sum + a.balanceMinor, 0),
        pendingMinor: inCurrency.reduce(
          (sum, a) => sum + (pending.get(a.id) ?? 0),
          0,
        ),
        accountCount: inCurrency.length,
      };
    })
    .filter((t) => t.accountCount > 0);

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(
      Date.UTC(
        sixMonthsStart.getUTCFullYear(),
        sixMonthsStart.getUTCMonth() + i,
        1,
      ),
    );
    return { month: d.toISOString().slice(0, 7), inMinor: 0, outMinor: 0 };
  });
  for (const t of recent) {
    const bucket = months.find(
      (m) => m.month === t.createdAt.toISOString().slice(0, 7),
    );
    if (!bucket) continue;
    if (t.amountMinor > 0) bucket.inMinor += t.amountMinor;
    else bucket.outMinor += -t.amountMinor;
  }

  res.json({
    currency,
    totals,
    spendingByCategory: spending
      .map((s) => ({
        category: s.category,
        amountMinor: -(s._sum.amountMinor ?? 0),
      }))
      .sort((a, b) => b.amountMinor - a.amountMinor),
    cashflow: months,
  });
});
