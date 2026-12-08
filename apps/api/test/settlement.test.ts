import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db";
import { bus, type LiveEvent } from "../src/realtime/bus";
import { settlePendingCardPayments } from "../src/simulator/settlement";
import { simulateCardPayment } from "../src/simulator/simulator";
import { balanceOf, expectLedgerConsistent, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

const DELAY = 60_000;
const later = () => new Date(Date.now() + DELAY + 1_000);

/** Authorises a card payment the way the simulator does: money held, status PENDING. */
async function authorise(
  accountId: string,
  amountMinor: number,
  createdAt = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const account = await tx.account.update({
      where: { id: accountId },
      data: { balanceMinor: { decrement: amountMinor } },
    });
    return tx.transaction.create({
      data: {
        accountId,
        amountMinor: -amountMinor,
        currency: account.currency,
        description: "Card payment, Tesco",
        counterparty: "Tesco",
        category: "GROCERIES",
        type: "CARD_PAYMENT",
        status: "PENDING",
        createdAt,
      },
    });
  });
}

describe("card payment simulator", () => {
  it("creates card payments as PENDING and holds the money straight away", async () => {
    const alice = await signUp("Alice");
    // The simulator picks a random account and declines if funds are short; try until one posts.
    for (
      let i = 0;
      i < 20 &&
      (await prisma.transaction.count({ where: { type: "CARD_PAYMENT" } })) ===
        0;
      i++
    ) {
      await simulateCardPayment();
    }
    const payment = await prisma.transaction.findFirstOrThrow({
      where: { type: "CARD_PAYMENT" },
    });
    expect(payment.status).toBe("PENDING");
    expect(payment.settledAt).toBeNull();
    const account = payment.accountId === alice.gbp.id ? alice.gbp : alice.eur;
    expect(await balanceOf(account.id)).toBe(
      account.balanceMinor + payment.amountMinor,
    );
    await expectLedgerConsistent();
  });
});

describe("GET /api/accounts and /api/dashboard with pending payments", () => {
  it("reports the available balance, the pending total and the settled balance", async () => {
    const alice = await signUp("Alice");
    await authorise(alice.gbp.id, 12_50);
    await authorise(alice.gbp.id, 7_50);

    const res = await alice.agent.get("/api/accounts").expect(200);
    const gbp = res.body.accounts.find(
      (a: { id: string }) => a.id === alice.gbp.id,
    );
    expect(gbp).toMatchObject({
      balanceMinor: 980_00,
      pendingMinor: -20_00,
      settledBalanceMinor: 1_000_00,
    });
    const eur = res.body.accounts.find(
      (a: { id: string }) => a.id === alice.eur.id,
    );
    expect(eur).toMatchObject({
      balanceMinor: 200_00,
      pendingMinor: 0,
      settledBalanceMinor: 200_00,
    });

    const dash = await alice.agent
      .get("/api/dashboard?currency=GBP")
      .expect(200);
    expect(
      dash.body.totals.find((t: { currency: string }) => t.currency === "GBP"),
    ).toMatchObject({
      balanceMinor: 980_00,
      pendingMinor: -20_00,
    });
  });

  it("filters transactions by status", async () => {
    const alice = await signUp("Alice");
    await authorise(alice.gbp.id, 5_00);
    const pending = await alice.agent
      .get("/api/transactions?status=PENDING")
      .expect(200);
    expect(pending.body.items).toHaveLength(1);
    expect(pending.body.items[0]).toMatchObject({
      status: "PENDING",
      settledAt: null,
      amountMinor: -5_00,
    });
    const completed = await alice.agent
      .get("/api/transactions?status=COMPLETED")
      .expect(200);
    expect(
      completed.body.items.every(
        (t: { status: string }) => t.status === "COMPLETED",
      ),
    ).toBe(true);
    await alice.agent.get("/api/transactions?status=NOPE").expect(400);
  });
});

describe("settlePendingCardPayments", () => {
  it("leaves payments pending until the settlement delay has passed", async () => {
    const alice = await signUp("Alice");
    const payment = await authorise(alice.gbp.id, 10_00);
    const result = await settlePendingCardPayments({
      delayMs: DELAY,
      decide: () => "COMPLETED",
    });
    expect(result).toEqual({ completed: 0, reversed: 0 });
    expect(
      (
        await prisma.transaction.findUniqueOrThrow({
          where: { id: payment.id },
        })
      ).status,
    ).toBe("PENDING");
  });

  it("completes a payment: the money stays spent and nothing is pending any more", async () => {
    const alice = await signUp("Alice");
    const payment = await authorise(alice.gbp.id, 10_00);
    const now = later();

    const result = await settlePendingCardPayments({
      delayMs: DELAY,
      now,
      decide: () => "COMPLETED",
    });

    expect(result).toEqual({ completed: 1, reversed: 0 });
    const after = await prisma.transaction.findUniqueOrThrow({
      where: { id: payment.id },
    });
    expect(after.status).toBe("COMPLETED");
    expect(after.settledAt).toEqual(now);
    expect(await balanceOf(alice.gbp.id)).toBe(990_00);
    const res = await alice.agent.get("/api/accounts").expect(200);
    expect(
      res.body.accounts.find((a: { id: string }) => a.id === alice.gbp.id),
    ).toMatchObject({
      balanceMinor: 990_00,
      pendingMinor: 0,
      settledBalanceMinor: 990_00,
    });
    await expectLedgerConsistent();
  });

  it("reverses a payment: the hold is released and it no longer counts as spending", async () => {
    const alice = await signUp("Alice");
    const payment = await authorise(alice.gbp.id, 40_00);

    const result = await settlePendingCardPayments({
      delayMs: DELAY,
      now: later(),
      decide: () => "REVERSED",
    });

    expect(result).toEqual({ completed: 0, reversed: 1 });
    expect(
      (
        await prisma.transaction.findUniqueOrThrow({
          where: { id: payment.id },
        })
      ).status,
    ).toBe("REVERSED");
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00);
    const dash = await alice.agent
      .get("/api/dashboard?currency=GBP")
      .expect(200);
    expect(dash.body.spendingByCategory).toEqual([]);
    expect(
      dash.body.cashflow.reduce(
        (s: number, m: { outMinor: number }) => s + m.outMinor,
        0,
      ),
    ).toBe(0);
    await expectLedgerConsistent();
  });

  it("never releases the same hold twice when two settlement runs overlap", async () => {
    const alice = await signUp("Alice");
    await authorise(alice.gbp.id, 25_00);
    const now = later();

    const runs = await Promise.all([
      settlePendingCardPayments({
        delayMs: DELAY,
        now,
        decide: () => "REVERSED",
      }),
      settlePendingCardPayments({
        delayMs: DELAY,
        now,
        decide: () => "REVERSED",
      }),
    ]);

    expect(runs[0]!.reversed + runs[1]!.reversed).toBe(1);
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00);
    await expectLedgerConsistent();
  });

  it("tells the account holder live when a payment settles", async () => {
    const alice = await signUp("Alice");
    const payment = await authorise(alice.gbp.id, 3_00);
    const events: LiveEvent[] = [];
    const unsubscribe = bus.subscribe(alice.user.id, (e) => events.push(e));

    await settlePendingCardPayments({
      delayMs: DELAY,
      now: later(),
      decide: () => "COMPLETED",
    });
    unsubscribe();

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: "transaction.updated",
      transaction: { id: payment.id, status: "COMPLETED" },
      accountBalanceMinor: 997_00,
    });
  });

  it("only settles card payments", async () => {
    const alice = await signUp("Alice");
    await settlePendingCardPayments({
      delayMs: 0,
      now: later(),
      decide: () => "REVERSED",
    });
    // The welcome deposits are COMPLETED and must be untouched.
    expect(
      await prisma.transaction.count({ where: { status: "REVERSED" } }),
    ).toBe(0);
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00);
  });
});
