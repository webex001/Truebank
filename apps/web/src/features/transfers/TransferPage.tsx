import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import {
  Box,
  Button,
  Card,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router";
import { useAccounts } from "../../api/hooks";
import type { Transfer } from "../../api/types";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingBlock } from "../../components/StatusViews";
import { useFormat } from "../../lib/format";
import { TransferForm } from "./TransferForm";

function TransferSuccess({
  transfer,
  onAnother,
}: {
  transfer: Transfer;
  onAnother: () => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <Stack
      spacing={2}
      sx={{ alignItems: "center", textAlign: "center", py: 2 }}
    >
      <CheckCircleOutlineIcon
        sx={{ fontSize: 64, color: "success.main" }}
        aria-hidden
      />
      <Typography
        variant="h2"
        ref={heading}
        tabIndex={-1}
        sx={{ outline: "none", fontSize: "1.5rem" }}
      >
        {t("transfer.successTitle")}
      </Typography>
      <Typography>
        {t("transfer.successBody", {
          amount: format.money(transfer.amountMinor, transfer.currency),
          name: transfer.recipientName,
        })}
      </Typography>
      <Typography color="text.secondary">
        {t("transfer.newBalance", {
          balance: format.money(transfer.fromBalanceMinor, transfer.currency),
        })}
      </Typography>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ pt: 1 }}
      >
        <Button variant="contained" onClick={onAnother}>
          {t("transfer.another")}
        </Button>
        <Button component={RouterLink} to="/transactions">
          {t("transfer.viewTransactions")}
        </Button>
      </Stack>
    </Stack>
  );
}

export function TransferPage() {
  const { t } = useTranslation();
  const accounts = useAccounts();
  const [completed, setCompleted] = useState<Transfer | null>(null);
  // Remounting the form (new key) after "send another" resets all its state.
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <PageHeader
        title={t("transfer.title")}
        subtitle={t("transfer.subtitle")}
      />
      <Box sx={{ maxWidth: 560 }}>
        <Card>
          <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
            {accounts.isPending ? (
              <LoadingBlock height={320} />
            ) : accounts.isError ? (
              <ErrorState
                error={accounts.error}
                onRetry={() => void accounts.refetch()}
              />
            ) : completed ? (
              <TransferSuccess
                transfer={completed}
                onAnother={() => {
                  setCompleted(null);
                  setFormKey((k) => k + 1);
                }}
              />
            ) : (
              <TransferForm
                key={formKey}
                accounts={accounts.data}
                onSuccess={setCompleted}
              />
            )}
          </CardContent>
        </Card>
      </Box>
    </>
  );
}
