import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db";
import { buildSchedule } from "../src/modules/loans/amortisation";
import { balanceOf, expectLedgerConsistent, resetDb, signUp } from "./helpers";

beforeEach(resetDb);

async function giveLoan(
  userId: string,
  principalMinor = 600_00,
  termMonths = 3,
) {
  const startDate = new Date();
  const schedule = buildSchedule(principalMinor, 990, termMonths, startDate);
  return prisma.loan.create({
    data: {
      userId,
      productName: "Test Loan",
      currency: "GBP",
      principalMinor,
      outstandingMinor: principalMinor,
      aprBps: 990,
      termMonths,
      monthlyPaymentMinor: schedule.monthlyPaymentMinor,
      startDate,
      instalments: { create: schedule.instalments },
    },
  });
}

describe("loans", () => {
  it("lists loans with the next instalment due", async () => {
    const alice = await signUp("Alice");
    await giveLoan(alice.user.id);
    const res = await alice.agent.get("/api/loans").expect(200);
    expect(res.body.loans).toHaveLength(1);
    expect(res.body.loans[0]).toMatchObject({
      paidInstalments: 0,
      status: "ACTIVE",
    });
    expect(res.body.loans[0].nextInstalment).toMatchObject({
      number: 1,
      status: "DUE",
    });
  });

  it("pays the next instalment from a chosen account", async () => {
    const alice = await signUp("Alice");
    const loan = await giveLoan(alice.user.id);
    const first = await prisma.loanInstalment.findFirstOrThrow({
      where: { loanId: loan.id, number: 1 },
    });

    const res = await alice.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: alice.gbp.id })
      .expect(201);

    expect(res.body.loan.paidInstalments).toBe(1);
    expect(res.body.loan.outstandingMinor).toBe(600_00 - first.principalMinor);
    expect(res.body.loan.instalments[0].status).toBe("PAID");
    expect(res.body.loan.nextInstalment.number).toBe(2);
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00 - first.totalMinor);
    await expectLedgerConsistent();
  });

  it("settles the loan after the final instalment and refuses further payments", async () => {
    const alice = await signUp("Alice");
    const loan = await giveLoan(alice.user.id, 300_00, 2);
    await alice.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: alice.gbp.id })
      .expect(201);
    const last = await alice.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: alice.gbp.id })
      .expect(201);
    expect(last.body.loan).toMatchObject({
      status: "SETTLED",
      outstandingMinor: 0,
      nextInstalment: null,
    });

    const again = await alice.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: alice.gbp.id })
      .expect(422);
    expect(again.body.error.code).toBe("LOAN_SETTLED");
  });

  it("rejects repaying a GBP loan from a EUR account", async () => {
    const alice = await signUp("Alice");
    const loan = await giveLoan(alice.user.id);
    const res = await alice.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: alice.eur.id })
      .expect(422);
    expect(res.body.error.code).toBe("CURRENCY_MISMATCH");
  });

  it("rolls back the instalment if the account cannot cover it", async () => {
    const alice = await signUp("Alice");
    const loan = await giveLoan(alice.user.id, 6_000_00, 2); // ~£3,000 instalments
    const res = await alice.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: alice.gbp.id })
      .expect(422);
    expect(res.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(
      await prisma.loanInstalment.count({
        where: { loanId: loan.id, paidAt: { not: null } },
      }),
    ).toBe(0);
    expect(await balanceOf(alice.gbp.id)).toBe(1_000_00);
  });

  it("hides other customers’ loans", async () => {
    const alice = await signUp("Alice");
    const mallory = await signUp("Mallory");
    const loan = await giveLoan(alice.user.id);
    await mallory.agent.get(`/api/loans/${loan.id}`).expect(404);
    await mallory.agent
      .post(`/api/loans/${loan.id}/repayments`)
      .send({ fromAccountId: mallory.gbp.id })
      .expect(404);
  });
});
