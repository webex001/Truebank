import { randomInt } from "node:crypto";

/** Truebank's (fictional) sort code. */
export const TRUEBANK_SORT_CODE = "04-12-34";

export function generateAccountNumber(): string {
  return String(randomInt(10_000_000, 100_000_000));
}
