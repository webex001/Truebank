export interface ScheduledInstalment {
  number: number;
  dueDate: Date;
  principalMinor: number;
  interestMinor: number;
  totalMinor: number;
}

export interface AmortisationResult {
  monthlyPaymentMinor: number;
  totalInterestMinor: number;
  instalments: ScheduledInstalment[];
}

/** Adds whole calendar months, clamping to the last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return d;
}

/**
 * Standard repayment (annuity) loan schedule: equal monthly payments, where each
 * payment covers that month's interest and the rest repays principal.
 *
 *   payment = P * r / (1 - (1 + r)^-n)     r = monthly rate, n = months
 *
 * All amounts are integer minor units. Rounding is done per instalment, and the
 * final instalment absorbs any rounding difference so that the principal
 * repaid always sums to exactly the amount borrowed.
 */
export function buildSchedule(
  principalMinor: number,
  aprBps: number,
  termMonths: number,
  startDate: Date,
): AmortisationResult {
  if (!Number.isInteger(principalMinor) || principalMinor <= 0)
    throw new RangeError("principal must be a positive integer");
  if (!Number.isInteger(termMonths) || termMonths <= 0)
    throw new RangeError("term must be a positive integer");
  if (aprBps < 0) throw new RangeError("APR cannot be negative");

  const r = aprBps / 10_000 / 12;
  const payment =
    r === 0
      ? Math.ceil(principalMinor / termMonths)
      : Math.round((principalMinor * r) / (1 - (1 + r) ** -termMonths));

  const instalments: ScheduledInstalment[] = [];
  let remaining = principalMinor;
  let totalInterestMinor = 0;

  for (let n = 1; n <= termMonths; n++) {
    const interestMinor = Math.round(remaining * r);
    const isLast = n === termMonths;
    const principalPart = isLast
      ? remaining
      : Math.min(payment - interestMinor, remaining);
    remaining -= principalPart;
    totalInterestMinor += interestMinor;
    instalments.push({
      number: n,
      dueDate: addMonths(startDate, n),
      principalMinor: principalPart,
      interestMinor,
      totalMinor: principalPart + interestMinor,
    });
  }

  return { monthlyPaymentMinor: payment, totalInterestMinor, instalments };
}
