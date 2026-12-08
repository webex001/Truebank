import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  IconButton,
  Snackbar,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router";
import { useAccounts } from "../../api/hooks";
import type { Account } from "../../api/types";
import { Money } from "../../components/Money";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingBlock } from "../../components/StatusViews";
import { formatSortCode } from "../../lib/format";

function AccountCard({
  account,
  onCopied,
}: {
  account: Account;
  onCopied: () => void;
}) {
  const { t } = useTranslation();
  const headingId = `account-${account.id}`;

  const copy = async () => {
    await navigator.clipboard.writeText(
      `${account.name}\n${account.sortCode}\n${account.accountNumber}`,
    );
    onCopied();
  };

  return (
    <Card
      component="article"
      aria-labelledby={headingId}
      sx={{ display: "flex", flexDirection: "column" }}
    >
      <CardContent sx={{ p: 3, flexGrow: 1 }}>
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            alignItems: "flex-start",
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="h2" id={headingId}>
              {account.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t(`accounts.type.${account.type}`)}
            </Typography>
          </Box>
          <Chip label={account.currency} size="small" />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {t("accounts.available")}
        </Typography>
        <Money
          minor={account.balanceMinor}
          currency={account.currency}
          component="p"
          sx={{ fontSize: "1.9rem", fontWeight: 700 }}
        />
        <Box
          component="dl"
          sx={{
            display: "grid",
            gridTemplateColumns: "auto 1fr",
            columnGap: 2,
            rowGap: 0.5,
            mt: 2,
            mb: 0,
          }}
        >
          {/* Only worth showing when they differ from the available balance. */}
          {account.pendingMinor !== 0 && (
            <>
              <Typography component="dt" variant="body2" color="text.secondary">
                {t("accounts.balance")}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                <Money
                  minor={account.settledBalanceMinor}
                  currency={account.currency}
                  component="span"
                />
              </Typography>
              <Typography component="dt" variant="body2" color="text.secondary">
                {t("accounts.pending")}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                <Money
                  minor={account.pendingMinor}
                  currency={account.currency}
                  component="span"
                />
              </Typography>
            </>
          )}
          <Typography component="dt" variant="body2" color="text.secondary">
            {t("accounts.sortCode")}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}
          >
            {formatSortCode(account.sortCode)}
          </Typography>
          <Typography component="dt" variant="body2" color="text.secondary">
            {t("accounts.accountNumber")}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}
          >
            {account.accountNumber}
          </Typography>
        </Box>
      </CardContent>
      <CardActions sx={{ px: 3, pb: 2, justifyContent: "space-between" }}>
        <Button
          component={RouterLink}
          to={`/transactions?accountId=${account.id}`}
        >
          {t("accounts.viewTransactions")}
        </Button>
        <Tooltip title={t("accounts.copyDetails")}>
          <IconButton
            onClick={copy}
            aria-label={`${t("accounts.copyDetails")}: ${account.name}`}
          >
            <ContentCopyIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </CardActions>
    </Card>
  );
}

export function AccountsPage() {
  const { t } = useTranslation();
  const accounts = useAccounts();
  const [copied, setCopied] = useState(false);

  return (
    <>
      <PageHeader
        title={t("accounts.title")}
        subtitle={t("accounts.subtitle")}
      />
      {accounts.isPending ? (
        <LoadingBlock height={220} />
      ) : accounts.isError ? (
        <ErrorState
          error={accounts.error}
          onRetry={() => void accounts.refetch()}
        />
      ) : (
        <Box
          sx={{
            display: "grid",
            gap: 3,
            gridTemplateColumns:
              "repeat(auto-fill, minmax(min(100%, 320px), 1fr))",
          }}
        >
          {accounts.data.map((a) => (
            <AccountCard
              key={a.id}
              account={a}
              onCopied={() => setCopied(true)}
            />
          ))}
        </Box>
      )}
      <Snackbar
        open={copied}
        autoHideDuration={3000}
        onClose={() => setCopied(false)}
        message={t("accounts.copied")}
        slotProps={{ content: { role: "status" } }}
      />
    </>
  );
}
