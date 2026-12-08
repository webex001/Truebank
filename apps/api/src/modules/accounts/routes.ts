import { Router } from "express";
import { currentUserId } from "../../auth/session";
import { prisma } from "../../db";
import { toAccount } from "../../serializers";
import { pendingByAccount } from "./pending";

export const accountsRouter = Router();

accountsRouter.get("/", async (req, res) => {
  const userId = currentUserId(req);
  const [accounts, pending] = await Promise.all([
    prisma.account.findMany({
      where: { userId },
      orderBy: [{ type: "asc" }, { createdAt: "asc" }],
    }),
    pendingByAccount(userId),
  ]);
  res.json({ accounts: accounts.map((a) => toAccount(a, pending.get(a.id))) });
});
