import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { Loan } from "../../api/types";
import { useFormat } from "../../lib/format";

/** Key loan facts as a description list: label/value pairs read correctly by screen readers. */
export function LoanFacts({ loan }: { loan: Loan }) {
  const { t } = useTranslation();
  const format = useFormat();
  const facts = [
    [t("loans.borrowed"), format.money(loan.principalMinor, loan.currency)],
    [
      t("loans.monthlyPayment"),
      format.money(loan.monthlyPaymentMinor, loan.currency),
    ],
    [t("loans.apr"), format.percent(loan.aprBps)],
    [t("loans.term"), t("loans.months", { count: loan.termMonths })],
  ] as const;
  return (
    <Box
      component="dl"
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" },
        gap: 2,
        m: 0,
      }}
    >
      {facts.map(([label, value]) => (
        <Box key={label}>
          <Typography component="dt" variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography
            component="dd"
            variant="amount"
            sx={{ m: 0, display: "block" }}
          >
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function LoanProgress({ loan }: { loan: Loan }) {
  const { t } = useTranslation();
  const format = useFormat();
  const repaidPct =
    ((loan.principalMinor - loan.outstandingMinor) / loan.principalMinor) * 100;
  return (
    <Stack spacing={1}>
      <Stack
        direction="row"
        sx={{ justifyContent: "space-between", alignItems: "baseline" }}
      >
        <Box>
          <Typography variant="body2" color="text.secondary">
            {t("loans.outstanding")}
          </Typography>
          <Typography
            variant="amount"
            component="p"
            sx={{ fontSize: "1.75rem", fontWeight: 700 }}
          >
            {format.money(loan.outstandingMinor, loan.currency)}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary">
          {t("loans.progress", {
            paid: loan.paidInstalments,
            total: loan.termMonths,
          })}
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={repaidPct}
        aria-label={t("loans.progressLabel")}
      />
    </Stack>
  );
}
