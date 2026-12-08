import { Router } from "express";
import { z } from "zod";
import { currentUserId } from "../../auth/session";
import { prisma } from "../../db";
import { AppError } from "../../lib/error";

export const recipientsRouter = Router();

/**
 * A simple "Confirmation of Payee" check: before sending money, show the payer
 * who they are paying (first name + last initial only) and which currencies the
 * recipient can receive.
 */
recipientsRouter.get("/lookup", async (req, res) => {
  const { email } = z
    .object({ email: z.string().trim().toLowerCase().email() })
    .parse(req.query);
  const recipient = await prisma.user.findUnique({
    where: { email },
    include: { accounts: { select: { currency: true } } },
  });
  if (!recipient)
    throw new AppError(
      404,
      "RECIPIENT_NOT_FOUND",
      "No Truebank customer has that email",
    );
  if (recipient.id === currentUserId(req)) {
    throw new AppError(
      400,
      "SELF_TRANSFER",
      "You cannot send money to yourself",
    );
  }
  res.json({
    displayName: `${recipient.firstName} ${recipient.lastName.charAt(0)}.`,
    currencies: [...new Set(recipient.accounts.map((a) => a.currency))].sort(),
  });
});
