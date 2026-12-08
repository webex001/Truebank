// Friendly aliases over the types generated from apps/api/openapi.yaml.
// Regenerate with `npm run gen:api-types` after changing the API contract.
import type { components } from "./schema";

type Schemas = components["schemas"];

export type User = Schemas["User"];
export type Account = Schemas["Account"];
export type Transaction = Schemas["Transaction"];
export type TransactionStatus = Schemas["TransactionStatus"];
export type TransactionPage = Schemas["TransactionPage"];
export type Currency = Schemas["Currency"];
export type Category = Schemas["Category"];
export type Recipient = Schemas["Recipient"];
export type TransferRequest = Schemas["TransferRequest"];
export type Transfer = Schemas["Transfer"];
export type Loan = Schemas["Loan"];
export type LoanDetail = Schemas["LoanDetail"];
export type Instalment = Schemas["Instalment"];
export type Dashboard = Schemas["Dashboard"];
export type LiveEvent = Schemas["LiveEvent"];
export type ErrorBody = Schemas["ErrorBody"];

export const TRANSACTION_STATUSES: TransactionStatus[] = [
  "PENDING",
  "COMPLETED",
  "REVERSED",
];

export const CATEGORIES: Category[] = [
  "GROCERIES",
  "EATING_OUT",
  "TRANSPORT",
  "BILLS",
  "SHOPPING",
  "ENTERTAINMENT",
  "INCOME",
  "TRANSFERS",
  "LOANS",
  "OTHER",
];
