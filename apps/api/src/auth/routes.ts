import bcrypt from "bcryptjs";
import { type Request, type Response, Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { config } from "../config";
import { prisma } from "../db";
import {
  generateAccountNumber,
  TRUEBANK_SORT_CODE,
} from "../lib/accountNumbers";
import { AppError } from "../lib/error";
import { toUser } from "../serializers";
import {
  clearSession,
  currentUserId,
  requireAuth,
  setSession,
} from "./session";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(254);

const registerSchema = z.object({
  email,
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/\d/, "Password must contain a number"),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
});

const loginSchema = z.object({ email, password: z.string().min(1).max(128) });

// Compared against when the email doesn't exist, so a login attempt takes the
// same time whether or not the account exists (prevents user enumeration).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

// New users get starter balances so they can try transfers straight away.
const WELCOME_GBP_MINOR = 1_000_00;
const WELCOME_EUR_MINOR = 200_00;

export const authRouter = Router();

const rateLimited = (_req: Request, res: Response) => {
  res.status(429).json({
    error: {
      code: "RATE_LIMITED",
      message: "Too many attempts. Try again later.",
    },
  });
};

// Per client IP: slows down one machine hammering sign-in or sign-up.
authRouter.use(
  ["/login", "/register"],
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.NODE_ENV === "test" ? 1000 : 20,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: rateLimited,
  }),
);

// Per account: the IP limit alone lets an attacker with many addresses keep
// guessing one customer's password. Only failed attempts count, so the owner
// signing in normally is never limited.
export const MAX_FAILED_LOGINS_PER_EMAIL = 5;
authRouter.post(
  "/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: MAX_FAILED_LOGINS_PER_EMAIL,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const parsed = email.safeParse(req.body?.email);
      return `email:${parsed.success ? parsed.data : ""}`;
    },
    standardHeaders: false,
    legacyHeaders: false,
    handler: rateLimited,
  }),
);

authRouter.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body);
  const existing = await prisma.user.findUnique({
    where: { email: body.email },
  });
  if (existing)
    throw new AppError(
      409,
      "EMAIL_TAKEN",
      "An account with this email already exists",
    );

  const passwordHash = await bcrypt.hash(body.password, 12);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: body.email,
        passwordHash,
        firstName: body.firstName,
        lastName: body.lastName,
      },
    });
    const starters = [
      {
        name: "Everyday Account",
        currency: "GBP" as const,
        amount: WELCOME_GBP_MINOR,
      },
      {
        name: "Euro Account",
        currency: "EUR" as const,
        amount: WELCOME_EUR_MINOR,
      },
    ];
    for (const s of starters) {
      await tx.account.create({
        data: {
          userId: created.id,
          name: s.name,
          type: "CURRENT",
          currency: s.currency,
          sortCode: TRUEBANK_SORT_CODE,
          accountNumber: generateAccountNumber(),
          balanceMinor: s.amount,
          transactions: {
            create: {
              amountMinor: s.amount,
              currency: s.currency,
              description: "Welcome to Truebank",
              counterparty: "Truebank",
              category: "INCOME",
              type: "DEPOSIT",
            },
          },
        },
      });
    }
    return created;
  });

  setSession(res, user.id);
  res.status(201).json({ user: toUser(user) });
});

authRouter.post("/login", async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  const ok = await bcrypt.compare(
    body.password,
    user?.passwordHash ?? DUMMY_HASH,
  );
  if (!user || !ok)
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Email or password is incorrect",
    );
  setSession(res, user.id);
  res.json({ user: toUser(user) });
});

authRouter.post("/logout", (_req, res) => {
  clearSession(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: currentUserId(req) },
  });
  if (!user) {
    clearSession(res);
    throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  }
  res.json({ user: toUser(user) });
});
