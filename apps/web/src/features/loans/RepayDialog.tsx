import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAccounts, useRepayLoan } from "../../api/hooks";
import type { Instalment, Loan } from "../../api/types";
import { errorMessage } from "../../lib/errors";
import { useFormat } from "../../lib/format";

interface Props {
  loan: Loan;
  instalment: Instalment;
  open: boolean;
  onClose: () => void;
  onPaid: () => void;
}

export function RepayDialog({
  loan,
  instalment,
  open,
  onClose,
  onPaid,
}: Props) {
  const { t } = useTranslation();
  const format = useFormat();
  const accounts = useAccounts();
  const repay = useRepayLoan(loan.id);

  // Only accounts in the loan's currency can repay it.
  const eligible =
    accounts.data?.filter((a) => a.currency === loan.currency) ?? [];
  const [accountId, setAccountId] = useState("");
  const selected = accountId || eligible[0]?.id || "";

  const pay = async () => {
    try {
      await repay.mutateAsync(selected);
      onPaid();
    } catch {
      // shown below via repay.error
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !repay.isPending && onClose()}
      fullWidth
      maxWidth="xs"
      slotProps={{ transition: { onExited: () => repay.reset() } }}
    >
      <DialogTitle>
        {t("loans.payTitle", { number: instalment.number })}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Typography>
            {t("loans.payment")}:{" "}
            <Typography
              component="strong"
              variant="amount"
              sx={{ fontSize: "1.15rem" }}
            >
              {format.money(instalment.totalMinor, loan.currency)}
            </Typography>
            <br />
            <Typography component="span" variant="body2" color="text.secondary">
              {t("loans.principal")}{" "}
              {format.money(instalment.principalMinor, loan.currency)} ·{" "}
              {t("loans.interest")}{" "}
              {format.money(instalment.interestMinor, loan.currency)}
            </Typography>
          </Typography>
          <TextField
            select
            label={t("loans.payFrom")}
            value={selected}
            onChange={(e) => setAccountId(e.target.value)}
          >
            {eligible.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.name}: {format.money(a.balanceMinor, a.currency)}
              </MenuItem>
            ))}
          </TextField>
          {repay.isError && (
            <Alert severity="error">{errorMessage(t, repay.error)}</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={repay.isPending}>
          {t("transfer.cancel")}
        </Button>
        <Button
          variant="contained"
          onClick={pay}
          loading={repay.isPending}
          disabled={!selected}
        >
          {t("loans.payConfirm", {
            amount: format.money(instalment.totalMinor, loan.currency),
          })}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
