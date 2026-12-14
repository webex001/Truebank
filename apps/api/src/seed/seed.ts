import type {
  Category,
  Currency,
  PrismaClient,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { TRUEBANK_SORT_CODE } from "../lib/accountNumbers";
import { addMonths, buildSchedule } from "../modules/loans/amortisation";
import { MERCHANTS } from "../simulator/merchants";

/** Demo login shown on the sign-in page and in the README. Test data only. */
export const DEMO_PASSWORD = "Truebank123!";

const DAY_MS = 24 * 60 * 60 * 1000;
// Longer than the dashboard's 6-month cash-flow window, so opening balances fall outside it.
const HISTORY_DAYS = 200;

/** Small deterministic PRNG so every seed produces the same realistic data. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface LedgerEvent {
  date: Date;
  amountMinor: number;
  description: string;
  counterparty: string;
  category: Category;
  type: TransactionType;
  /** Defaults to COMPLETED. */
  status?: TransactionStatus;
  /** Card payments are skipped (declined) if they would overdraw the account. */
  optional?: boolean;
}

interface Persona {
  email: string;
  firstName: string;
  lastName: string;
  employer: string;
  salaryMinor: number;
  rentMinor: number;
  seed: number;
  savings?: boolean;
  euro?: boolean;
  loan?: boolean;
}

const PERSONAS: Persona[] = [
  {
    email: "alex@truebank.dev",
    firstName: "Alex",
    lastName: "Morgan",
    employer: "Cardiff Tech Ltd",
    salaryMinor: 2_850_00,
    rentMinor: 950_00,
    seed: 1,
    savings: true,
    euro: true,
    loan: true,
  },
  {
    email: "sam@truebank.dev",
    firstName: "Sam",
    lastName: "Patel",
    employer: "Severn Health",
    salaryMinor: 3_200_00,
    rentMinor: 1_100_00,
    seed: 2,
    euro: true,
  },
  {
    email: "rhian@truebank.dev",
    firstName: "Rhian",
    lastName: "Evans",
    employer: "Bay Studios",
    salaryMinor: 2_400_00,
    rentMinor: 800_00,
    seed: 3,
  },
];

const EURO_MERCHANTS = [
  { name: "Carrefour", category: "GROCERIES" as const, min: 8, max: 60 },
  { name: "Café de Flore", category: "EATING_OUT" as const, min: 6, max: 30 },
  { name: "Renfe", category: "TRANSPORT" as const, min: 10, max: 55 },
];

function daysAgo(now: Date, n: number, hour = 9) {
  const d = new Date(now.getTime() - n * DAY_MS);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}

function monthlyOn(now: Date, day: number, start: Date): Date[] {
  const dates: Date[] = [];
  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), day, 8),
  );
  while (cursor <= now) {
    if (cursor >= start) dates.push(new Date(cursor));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return dates;
}

/** Applies events in date order and returns the final balance plus the rows to insert. */
function applyLedger(
  accountId: string,
  currency: Currency,
  events: LedgerEvent[],
  now: Date,
) {
  let balance = 0;
  const rows = [];
  const past = events
    .filter((e) => e.date <= now) // e.g. "today at 7pm" when it's only 1pm
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  // reserve[i]: balance needed before event i so that every mandatory event from
  // i onwards clears. Optional card payments may only spend above it, otherwise
  // early spending can leave a later direct debit or loan repayment unpayable.
  const reserve = new Array<number>(past.length + 1).fill(0);
  for (let i = past.length - 1; i >= 0; i--) {
    const e = past[i]!;
    reserve[i] = e.optional
      ? reserve[i + 1]!
      : Math.max(0, reserve[i + 1]! - e.amountMinor);
  }
  for (const [i, e] of past.entries()) {
    if (e.optional && balance + e.amountMinor < reserve[i + 1]!) continue;
    if (balance + e.amountMinor < 0)
      throw new Error(`Seed would overdraw account: ${e.description}`);
    balance += e.amountMinor;
    rows.push({
      accountId,
      currency,
      ...e,
      createdAt: e.date,
      optional: undefined,
    });
  }
  return { balance, rows: rows.map(({ optional: _o, date: _d, ...r }) => r) };
}

export async function seed(prisma: PrismaClient, now = new Date()) {
  await prisma.$transaction([
    prisma.transaction.deleteMany(),
    prisma.transfer.deleteMany(),
    prisma.loanInstalment.deleteMany(),
    prisma.loan.deleteMany(),
    prisma.account.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const historyStart = daysAgo(now, HISTORY_DAYS);

  for (const [index, p] of PERSONAS.entries()) {
    const rand = mulberry32(p.seed);
    const between = (min: number, max: number) =>
      Math.round((min + rand() * (max - min)) * 100);

    const user = await prisma.user.create({
      data: {
        email: p.email,
        passwordHash,
        firstName: p.firstName,
        lastName: p.lastName,
      },
    });

    const mkAccount = (
      name: string,
      type: "CURRENT" | "SAVINGS",
      currency: Currency,
      n: number,
    ) =>
      prisma.account.create({
        data: {
          userId: user.id,
          name,
          type,
          currency,
          sortCode: TRUEBANK_SORT_CODE,
          accountNumber: String(31_000_000 + index * 10 + n),
        },
      });

    const everyday = await mkAccount("Everyday Account", "CURRENT", "GBP", 1);
    const events: LedgerEvent[] = [
      {
        date: historyStart,
        amountMinor: 2_500_00,
        description: "Opening balance",
        counterparty: "Truebank",
        category: "INCOME",
        type: "DEPOSIT",
      },
    ];

    for (const d of monthlyOn(now, 25, historyStart)) {
      events.push({
        date: d,
        amountMinor: p.salaryMinor,
        description: `Salary, ${p.employer}`,
        counterparty: p.employer,
        category: "INCOME",
        type: "SALARY",
      });
    }
    const bills: [number, number, string, Category][] = [
      [1, p.rentMinor, "Cardiff Homes Lettings", "BILLS"],
      [1, 148_00, "Cardiff Council Tax", "BILLS"],
      [5, 96_00, "Octopus Energy", "BILLS"],
      [12, 22_00, "Vodafone", "BILLS"],
      [15, 11_99, "Spotify", "ENTERTAINMENT"],
    ];
    for (const [day, amount, name, category] of bills) {
      for (const d of monthlyOn(now, day, historyStart)) {
        events.push({
          date: d,
          amountMinor: -amount,
          description: `Direct debit, ${name}`,
          counterparty: name,
          category,
          type: "DIRECT_DEBIT",
        });
      }
    }
    for (let day = HISTORY_DAYS - 1; day >= 0; day--) {
      const purchases = rand() < 0.75 ? 1 + Math.floor(rand() * 2) : 0;
      for (let i = 0; i < purchases; i++) {
        const m = MERCHANTS[Math.floor(rand() * MERCHANTS.length)]!;
        events.push({
          date: daysAgo(now, day, 10 + Math.floor(rand() * 10)),
          amountMinor: -between(m.min, m.max),
          description: `Card payment, ${m.name}`,
          counterparty: m.name,
          category: m.category,
          type: "CARD_PAYMENT",
          optional: true,
        });
      }
    }

    // The latest card payments are still pending, as on a real account: the
    // money is held but the merchant hasn't settled yet. The settlement job
    // completes them once CARD_SETTLEMENT_DELAY_MS has passed.
    const pendingPurchases: [string, Category, number, number][] = [
      ["Pret A Manger", "EATING_OUT", 6_45, 4 * 60_000],
      ["Tesco", "GROCERIES", 23_80, 60_000],
    ];
    for (const [name, category, amount, ago] of pendingPurchases) {
      events.push({
        date: new Date(now.getTime() - ago),
        amountMinor: -amount,
        description: `Card payment, ${name}`,
        counterparty: name,
        category,
        type: "CARD_PAYMENT",
        status: "PENDING",
      });
    }

    if (p.savings) {
      const savings = await mkAccount("Rainy Day Saver", "SAVINGS", "GBP", 2);
      const savingsEvents: LedgerEvent[] = [
        {
          date: historyStart,
          amountMinor: 4_200_00,
          description: "Opening balance",
          counterparty: "Truebank",
          category: "INCOME",
          type: "DEPOSIT",
        },
      ];
      for (const d of monthlyOn(now, 26, historyStart)) {
        events.push({
          date: d,
          amountMinor: -300_00,
          description: "To Rainy Day Saver",
          counterparty: "Rainy Day Saver",
          category: "TRANSFERS",
          type: "TRANSFER_OUT",
        });
        savingsEvents.push({
          date: d,
          amountMinor: 300_00,
          description: "From Everyday Account",
          counterparty: "Everyday Account",
          category: "TRANSFERS",
          type: "TRANSFER_IN",
        });
      }
      const s = applyLedger(savings.id, "GBP", savingsEvents, now);
      await prisma.transaction.createMany({ data: s.rows });
      await prisma.account.update({
        where: { id: savings.id },
        data: { balanceMinor: s.balance },
      });
    }

    if (p.euro) {
      const euro = await mkAccount("Euro Account", "CURRENT", "EUR", 3);
      const euroEvents: LedgerEvent[] = [
        {
          date: historyStart,
          amountMinor: 650_00,
          description: "Opening balance",
          counterparty: "Truebank",
          category: "INCOME",
          type: "DEPOSIT",
        },
      ];
      for (let i = 0; i < 12; i++) {
        const m = EURO_MERCHANTS[Math.floor(rand() * EURO_MERCHANTS.length)]!;
        euroEvents.push({
          date: daysAgo(now, Math.floor(rand() * 60) + 1, 13),
          amountMinor: -between(m.min, m.max),
          description: `Card payment, ${m.name}`,
          counterparty: m.name,
          category: m.category,
          type: "CARD_PAYMENT",
          optional: true,
        });
      }
      const e = applyLedger(euro.id, "EUR", euroEvents, now);
      await prisma.transaction.createMany({ data: e.rows });
      await prisma.account.update({
        where: { id: euro.id },
        data: { balanceMinor: e.balance },
      });
    }

    if (p.loan) {
      const startDate = addMonths(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 3)),
        -7,
      );
      const principalMinor = 8_000_00;
      const schedule = buildSchedule(principalMinor, 790, 36, startDate);
      let repaidPrincipal = 0;
      const loan = await prisma.loan.create({
        data: {
          userId: user.id,
          productName: "Personal Loan",
          currency: "GBP",
          principalMinor,
          outstandingMinor: principalMinor,
          aprBps: 790,
          termMonths: 36,
          monthlyPaymentMinor: schedule.monthlyPaymentMinor,
          startDate,
        },
      });
      await prisma.loanInstalment.createMany({
        data: schedule.instalments.map((i) => {
          const paid = i.dueDate <= now;
          if (paid) repaidPrincipal += i.principalMinor;
          // Repayments from before the account history starts aren't in the ledger.
          if (paid && i.dueDate >= historyStart) {
            events.push({
              date: i.dueDate,
              amountMinor: -i.totalMinor,
              description: `Personal Loan repayment ${i.number}/36`,
              counterparty: "Truebank Loans",
              category: "LOANS",
              type: "LOAN_REPAYMENT",
            });
          }
          return { loanId: loan.id, ...i, paidAt: paid ? i.dueDate : null };
        }),
      });
      await prisma.loan.update({
        where: { id: loan.id },
        data: { outstandingMinor: principalMinor - repaidPrincipal },
      });
    }

    const ledger = applyLedger(everyday.id, "GBP", events, now);
    await prisma.transaction.createMany({ data: ledger.rows });
    await prisma.account.update({
      where: { id: everyday.id },
      data: { balanceMinor: ledger.balance },
    });
  }

  return { users: PERSONAS.map((p) => p.email) };
}
