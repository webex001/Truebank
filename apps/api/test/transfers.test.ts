import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db";
import { MAX_LOOKUPS_PER_USER } from "../src/modules/recipients/routes";
import { balanceOf, expectLedgerConsistent, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

const transfer = (
  fromAccountId: string,
  recipientEmail: string,
  amountMinor: number,
  idempotencyKey = randomUUID(),
) => ({
  fromAccountId,
  recipientEmail,
  amountMinor,
  reference: "Dinner",
  idempotencyKey,
});

describe("POST /api/transfers", () => {
  it("moves money between customers and writes both ledger entries", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");

    const res = await alice.agent
      .post("/api/transfers")
      .send(transfer(alice.gbp.id, bob.email, 125_50))
      .expect(201);

    expect(res.body.transfer).toMatchObject({
      amountMinor: 125_50,
      currency: "GBP",
      recipientName: "Bob U.",
    });
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00 - 125_50);
    expect(await balanceOf(bob.gbp.id)).toBe(1_000_00 + 125_50);

    const bobTx = await bob.agent
      .get(`/api/transactions?accountId=${bob.gbp.id}`)
      .expect(200);
    expect(bobTx.body.items[0]).toMatchObject({
      amountMinor: 125_50,
      type: "TRANSFER_IN",
      counterparty: "Alice User",
    });

    // The payer's statement shows only the payee's last initial.
    const aliceTx = await alice.agent
      .get(`/api/transactions?accountId=${alice.gbp.id}`)
      .expect(200);
    expect(aliceTx.body.items[0]).toMatchObject({
      type: "TRANSFER_OUT",
      counterparty: "Bob U.",
    });
    expect(JSON.stringify(aliceTx.body)).not.toContain("Bob User");
    await expectLedgerConsistent();
  });

  it("routes EUR payments to the recipient’s EUR account", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    await alice.agent
      .post("/api/transfers")
      .send(transfer(alice.eur.id, bob.email, 50_00))
      .expect(201);
    expect(await balanceOf(bob.eur.id)).toBe(250_00);
    expect(await balanceOf(bob.gbp.id)).toBe(1_000_00);
  });

  it("rejects a transfer larger than the balance and changes nothing", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const res = await alice.agent
      .post("/api/transfers")
      .send(transfer(alice.gbp.id, bob.email, 1_000_01))
      .expect(422);
    expect(res.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00);
    expect(await balanceOf(bob.gbp.id)).toBe(1_000_00);
    expect(await prisma.transfer.count()).toBe(0);
  });

  it("is idempotent: retrying with the same key sends the money once", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const body = transfer(alice.gbp.id, bob.email, 10_00);

    const first = await alice.agent
      .post("/api/transfers")
      .send(body)
      .expect(201);
    const retry = await alice.agent
      .post("/api/transfers")
      .send(body)
      .expect(200);

    expect(retry.body.transfer.id).toBe(first.body.transfer.id);
    expect(await balanceOf(alice.gbp.id)).toBe(990_00);
    expect(await prisma.transfer.count()).toBe(1);
  });

  it("refuses to reuse an idempotency key for a different payment", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const body = transfer(alice.gbp.id, bob.email, 10_00);
    await alice.agent.post("/api/transfers").send(body).expect(201);

    const res = await alice.agent
      .post("/api/transfers")
      .send({ ...body, amountMinor: 20_00 })
      .expect(409);
    expect(res.body.error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    await alice.agent
      .post("/api/transfers")
      .send({ ...body, reference: "Other" })
      .expect(409);
    expect(await balanceOf(alice.gbp.id)).toBe(990_00);
    expect(await prisma.transfer.count()).toBe(1);
  });

  it("never overdraws under concurrent transfers", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");

    // Five simultaneous £300 transfers from a £1,000 balance: only three can succeed.
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        alice.agent
          .post("/api/transfers")
          .send(transfer(alice.gbp.id, bob.email, 300_00)),
      ),
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 422)).toHaveLength(2);
    expect(await balanceOf(alice.gbp.id)).toBe(100_00);
    expect(await balanceOf(bob.gbp.id)).toBe(1_900_00);
    await expectLedgerConsistent();
  });

  it("cannot spend from another customer’s account", async () => {
    const alice = await signUp("Alice");
    const mallory = await signUp("Mallory");
    const res = await mallory.agent
      .post("/api/transfers")
      .send(transfer(alice.gbp.id, mallory.email, 10_00))
      .expect(404);
    expect(res.body.error.code).toBe("ACCOUNT_NOT_FOUND");
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00);
  });

  it("rejects paying yourself and unknown recipients", async () => {
    const alice = await signUp("Alice");
    const self = await alice.agent
      .post("/api/transfers")
      .send(transfer(alice.gbp.id, alice.email, 1_00))
      .expect(400);
    expect(self.body.error.code).toBe("SELF_TRANSFER");
    const unknown = await alice.agent
      .post("/api/transfers")
      .send(transfer(alice.gbp.id, "nobody@example.com", 1_00))
      .expect(404);
    expect(unknown.body.error.code).toBe("RECIPIENT_NOT_FOUND");
  });

  it("rejects a currency the recipient cannot receive", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    await prisma.transaction.deleteMany({ where: { accountId: bob.eur.id } });
    await prisma.account.delete({ where: { id: bob.eur.id } });
    const res = await alice.agent
      .post("/api/transfers")
      .send(transfer(alice.eur.id, bob.email, 1_00))
      .expect(422);
    expect(res.body.error.code).toBe("RECIPIENT_CURRENCY_UNSUPPORTED");
  });

  it("validates the amount", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    for (const amountMinor of [0, -100, 1.5, 25_000_01]) {
      await alice.agent
        .post("/api/transfers")
        .send(transfer(alice.gbp.id, bob.email, amountMinor))
        .expect(400);
    }
  });
});

describe("GET /api/recipients/lookup", () => {
  it("confirms the payee name with only a last initial", async () => {
    const alice = await signUp("Alice");
    const bob = await signUp("Bob");
    const res = await alice.agent
      .get(`/api/recipients/lookup?email=${encodeURIComponent(bob.email)}`)
      .expect(200);
    expect(res.body).toEqual({
      displayName: "Bob U.",
      currencies: ["EUR", "GBP"],
    });
  });

  it("caps lookups per user, so the customer list can't be enumerated", async () => {
    const mallory = await signUp("Mallory");
    const alice = await signUp("Alice");
    const lookup = (agent: typeof mallory.agent, n: number) =>
      agent.get(`/api/recipients/lookup?email=guess${n}%40example.com`);

    for (let i = 0; i < MAX_LOOKUPS_PER_USER; i++)
      await lookup(mallory.agent, i).expect(404);
    const blocked = await lookup(mallory.agent, 999).expect(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");

    // Another customer is unaffected.
    await lookup(alice.agent, 0).expect(404);
  });
});

describe("GET /api/transactions", () => {
  it("only returns the signed-in customer’s transactions, even if another account id is supplied", async () => {
    const alice = await signUp("Alice");
    const mallory = await signUp("Mallory");
    const res = await mallory.agent
      .get(`/api/transactions?accountId=${alice.gbp.id}`)
      .expect(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.total).toBe(0);
  });
});
