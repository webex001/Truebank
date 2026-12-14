import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { currentUserId } from "../../auth/session";
import { prisma } from "../../db";
import { AppError } from "../../lib/error";

export const recipientsRouter = Router();

// Each lookup says whether an email belongs to a customer and shows their
// name, so without a cap any signed-in user could list the customer base.
// Keyed on the user (this router sits behind requireAuth), not the IP.
export const MAX_LOOKUPS_PER_USER = 20;
recipientsRouter.use(
  "/lookup",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: MAX_LOOKUPS_PER_USER,
    keyGenerator: (req) => `user:${currentUserId(req)}`,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Too many payee checks. Try again later.",
        },
      });
    },
  }),
);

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
