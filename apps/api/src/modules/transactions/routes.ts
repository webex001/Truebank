import { Category, TransactionStatus, type Prisma } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { currentUserId } from "../../auth/session";
import { prisma } from "../../db";
import { toTransaction } from "../../serializers";

const querySchema = z.object({
  accountId: z.string().uuid().optional(),
  category: z.nativeEnum(Category).optional(),
  direction: z.enum(["in", "out"]).optional(),
  status: z.nativeEnum(TransactionStatus).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const transactionsRouter = Router();

transactionsRouter.get("/", async (req, res) => {
  const q = querySchema.parse(req.query);
  const where: Prisma.TransactionWhereInput = {
    // Scoping by owner here means a user can never read another user's
    // transactions, even by guessing an accountId.
    account: { userId: currentUserId(req) },
    ...(q.accountId && { accountId: q.accountId }),
    ...(q.category && { category: q.category }),
    ...(q.status && { status: q.status }),
    ...(q.direction === "in" && { amountMinor: { gt: 0 } }),
    ...(q.direction === "out" && { amountMinor: { lt: 0 } }),
    ...(q.search && {
      OR: [
        { description: { contains: q.search, mode: "insensitive" } },
        { counterparty: { contains: q.search, mode: "insensitive" } },
      ],
    }),
  };

  const [total, items] = await prisma.$transaction([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);

  res.json({
    items: items.map(toTransaction),
    total,
    page: q.page,
    pageSize: q.pageSize,
  });
});
