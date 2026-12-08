import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/db";

export const app = createApp();

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Transaction", "Transfer", "LoanInstalment", "Loan", "Account", "User" CASCADE',
  );
}

let counter = 0;

/** Registers a fresh user and returns a supertest agent that keeps their session cookie. */
export async function signUp(firstName = "Test") {
  counter += 1;
  const email = `${firstName.toLowerCase()}${counter}-${randomUUID().slice(0, 6)}@example.com`;
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/register")
    .send({ email, password: "CorrectHorse9", firstName, lastName: "User" })
    .expect(201);
  const accounts = await agent.get("/api/accounts").expect(200);
  const gbp = accounts.body.accounts.find(
    (a: { currency: string }) => a.currency === "GBP",
  );
  const eur = accounts.body.accounts.find(
    (a: { currency: string }) => a.currency === "EUR",
  );
  return { agent, email, user: res.body.user as { id: string }, gbp, eur };
}

export async function balanceOf(accountId: string) {
  const a = await prisma.account.findUniqueOrThrow({
    where: { id: accountId },
  });
  return a.balanceMinor;
}

/**
 * The core ledger invariant: the (available) balance always equals the sum of
 * completed and pending transactions. Reversed ones are left out: their hold was released.
 */
export async function expectLedgerConsistent() {
  const accounts = await prisma.account.findMany({
    include: { transactions: { where: { status: { not: "REVERSED" } } } },
  });
  for (const a of accounts) {
    const sum = a.transactions.reduce((s, t) => s + t.amountMinor, 0);
    if (sum !== a.balanceMinor) {
      throw new Error(
        `Ledger mismatch on ${a.id}: balance ${a.balanceMinor} != sum ${sum}`,
      );
    }
  }
}
