import type {
  Account,
  Dashboard,
  LoanDetail,
  Transaction,
  User,
} from "../api/types";

export const user: User = {
  id: "u-1",
  email: "alex@example.com",
  firstName: "Alex",
  lastName: "Morgan",
};

export const gbpAccount: Account = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Everyday Account",
  type: "CURRENT",
  currency: "GBP",
  sortCode: "04-12-34",
  accountNumber: "31000001",
  // Available balance: the pending Tesco payment below is already taken off.
  balanceMinor: 1_000_00,
  pendingMinor: -12_30,
  settledBalanceMinor: 1_012_30,
};

export const eurAccount: Account = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Euro Account",
  type: "CURRENT",
  currency: "EUR",
  sortCode: "04-12-34",
  accountNumber: "31000003",
  balanceMinor: 200_00,
  pendingMinor: 0,
  settledBalanceMinor: 200_00,
};

export const accounts = [gbpAccount, eurAccount];

export const transactions: Transaction[] = [
  {
    id: "t-1",
    accountId: gbpAccount.id,
    amountMinor: -12_30,
    currency: "GBP",
    description: "Card payment, Tesco",
    counterparty: "Tesco",
    category: "GROCERIES",
    type: "CARD_PAYMENT",
    status: "PENDING",
    settledAt: null,
    createdAt: "2026-12-06T10:00:00.000Z",
  },
  {
    id: "t-2",
    accountId: gbpAccount.id,
    amountMinor: 2_850_00,
    currency: "GBP",
    description: "Salary, Cardiff Tech Ltd",
    counterparty: "Cardiff Tech Ltd",
    category: "INCOME",
    type: "SALARY",
    status: "COMPLETED",
    settledAt: null,
    createdAt: "2026-11-25T08:00:00.000Z",
  },
];

export const dashboard: Dashboard = {
  currency: "GBP",
  totals: [
    {
      currency: "GBP",
      balanceMinor: 1_000_00,
      pendingMinor: -12_30,
      accountCount: 1,
    },
    { currency: "EUR", balanceMinor: 200_00, pendingMinor: 0, accountCount: 1 },
  ],
  spendingByCategory: [
    { category: "BILLS", amountMinor: 300_00 },
    { category: "GROCERIES", amountMinor: 100_00 },
  ],
  cashflow: [
    { month: "2026-07", inMinor: 2_850_00, outMinor: 2_100_00 },
    { month: "2026-08", inMinor: 2_850_00, outMinor: 2_400_00 },
    { month: "2026-09", inMinor: 2_850_00, outMinor: 2_300_00 },
    { month: "2026-10", inMinor: 2_850_00, outMinor: 2_700_00 },
    { month: "2026-11", inMinor: 2_850_00, outMinor: 2_500_00 },
    { month: "2026-12", inMinor: 0, outMinor: 400_00 },
  ],
};

export const loan: LoanDetail = {
  id: "33333333-3333-4333-8333-333333333333",
  productName: "Personal Loan",
  currency: "GBP",
  principalMinor: 600_00,
  outstandingMinor: 400_00,
  aprBps: 790,
  termMonths: 3,
  monthlyPaymentMinor: 202_64,
  startDate: "2026-10-03T00:00:00.000Z",
  status: "ACTIVE",
  paidInstalments: 1,
  nextInstalment: {
    id: "i-2",
    number: 2,
    dueDate: "2027-01-03T00:00:00.000Z",
    principalMinor: 200_00,
    interestMinor: 2_64,
    totalMinor: 202_64,
    paidAt: null,
    status: "DUE",
  },
  instalments: [
    {
      id: "i-1",
      number: 1,
      dueDate: "2026-12-03T00:00:00.000Z",
      principalMinor: 200_00,
      interestMinor: 3_95,
      totalMinor: 203_95,
      paidAt: "2026-12-03T00:00:00.000Z",
      status: "PAID",
    },
    {
      id: "i-2",
      number: 2,
      dueDate: "2027-01-03T00:00:00.000Z",
      principalMinor: 200_00,
      interestMinor: 2_64,
      totalMinor: 202_64,
      paidAt: null,
      status: "DUE",
    },
    {
      id: "i-3",
      number: 3,
      dueDate: "2027-02-03T00:00:00.000Z",
      principalMinor: 200_00,
      interestMinor: 1_32,
      totalMinor: 201_32,
      paidAt: null,
      status: "UPCOMING",
    },
  ],
};
