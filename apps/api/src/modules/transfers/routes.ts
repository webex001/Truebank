import { Router } from "express";
import { z } from "zod";
import { currentUserId } from "../../auth/session";
import { createTransfer, MAX_TRANSFER_MINOR } from "./service";

const transferSchema = z.object({
  fromAccountId: z.string().uuid(),
  recipientEmail: z.string().trim().toLowerCase().email(),
  amountMinor: z.number().int().positive().max(MAX_TRANSFER_MINOR),
  reference: z.string().trim().max(18).default(""),
  idempotencyKey: z.string().uuid(),
});

export const transfersRouter = Router();

transfersRouter.post("/", async (req, res) => {
  const input = transferSchema.parse(req.body);
  const { transfer, replayed } = await createTransfer(
    currentUserId(req),
    input,
  );
  res.status(replayed ? 200 : 201).json({ transfer });
});
