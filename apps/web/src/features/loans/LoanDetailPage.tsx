import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckIcon from "@mui/icons-material/Check";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  type ChipProps,
} from "@mui/material";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink, useParams } from "react-router";
import { useLoan } from "../../api/hooks";
import type { Instalment } from "../../api/types";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingBlock } from "../../components/StatusViews";
import { useFormat } from "../../lib/format";
import { LoanFacts, LoanProgress } from "./LoanSummary";
import { RepayDialog } from "./RepayDialog";

/**
 * Paid instalments are the past: a quiet tick. Only the instalment that needs
 * action gets filled colour (navy when due, red when overdue), so it's the one
 * thing on the schedule that stands out.
 */
const STATUS_CHIP: Record<
  Instalment["status"],
  Pick<ChipProps, "color" | "variant">
> = {
  PAID: { color: "default", variant: "outlined" },
  DUE: { color: "primary", variant: "filled" },
  OVERDUE: { color: "error", variant: "filled" },
  UPCOMING: { color: "default", variant: "outlined" },
};

export function LoanDetailPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const { id = "" } = useParams();
  const loan = useLoan(id);
  const [payOpen, setPayOpen] = useState(false);
  const [paid, setPaid] = useState(false);

  const back = (
    <Button
      component={RouterLink}
      to="/loans"
      startIcon={<ArrowBackIcon />}
      sx={{ mb: 2, ml: -1 }}
    >
      {t("loans.back")}
    </Button>
  );

  if (loan.isPending)
    return (
      <>
        {back}
        <LoadingBlock height={400} />
      </>
    );
  if (loan.isError)
    return (
      <>
        {back}
        <ErrorState error={loan.error} onRetry={() => void loan.refetch()} />
      </>
    );

  const data = loan.data;
  const totalInterest = data.instalments.reduce(
    (s, i) => s + i.interestMinor,
    0,
  );

  return (
    <>
      {back}
      <PageHeader
        title={data.productName}
        actions={
          data.nextInstalment && (
            <Button
              variant="contained"
              size="large"
              onClick={() => setPayOpen(true)}
            >
              {t("loans.makePayment")}
            </Button>
          )
        }
      />

      <Stack spacing={3}>
        <Card>
          <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
            {data.status === "SETTLED" && (
              <Alert severity="success" sx={{ mb: 2 }}>
                {t("loans.settled")}
              </Alert>
            )}
            <LoanProgress loan={data} />
            <Box sx={{ mt: 3 }}>
              <LoanFacts loan={data} />
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              {t("loans.totalInterest")}:{" "}
              {format.money(totalInterest, data.currency)}
            </Typography>
          </CardContent>
        </Card>

        <Card component="section" aria-labelledby="schedule-heading">
          <CardContent sx={{ p: { xs: 2, sm: 3 }, pb: 0 }}>
            <Typography variant="h2" id="schedule-heading">
              {t("loans.schedule")}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t("loans.scheduleCaption")}
            </Typography>
          </CardContent>
          <TableContainer
            sx={{ maxHeight: 520 }}
            tabIndex={0}
            aria-labelledby="schedule-heading"
          >
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t("loans.number")}</TableCell>
                  <TableCell>{t("loans.dueDate")}</TableCell>
                  <TableCell
                    align="right"
                    sx={{ display: { xs: "none", sm: "table-cell" } }}
                  >
                    {t("loans.principal")}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ display: { xs: "none", sm: "table-cell" } }}
                  >
                    {t("loans.interest")}
                  </TableCell>
                  <TableCell align="right">{t("loans.payment")}</TableCell>
                  <TableCell>{t("loans.status")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.instalments.map((i) => (
                  <TableRow
                    key={i.id}
                    selected={i.status === "DUE"}
                    aria-current={i.status === "DUE" ? "step" : undefined}
                  >
                    <TableCell>{i.number}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {format.date(i.dueDate)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        display: { xs: "none", sm: "table-cell" },
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {format.money(i.principalMinor, data.currency)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        display: { xs: "none", sm: "table-cell" },
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {format.money(i.interestMinor, data.currency)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        fontVariantNumeric: "tabular-nums",
                        fontWeight: 600,
                      }}
                    >
                      {format.money(i.totalMinor, data.currency)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        {...STATUS_CHIP[i.status]}
                        icon={i.status === "PAID" ? <CheckIcon /> : undefined}
                        label={t(`loans.statusValues.${i.status}`)}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Stack>

      {data.nextInstalment && (
        <RepayDialog
          loan={data}
          instalment={data.nextInstalment}
          open={payOpen}
          onClose={() => setPayOpen(false)}
          onPaid={() => {
            setPayOpen(false);
            setPaid(true);
          }}
        />
      )}
      <Snackbar
        open={paid}
        autoHideDuration={4000}
        onClose={() => setPaid(false)}
      >
        <Alert
          role="status"
          severity="success"
          variant="filled"
          onClose={() => setPaid(false)}
        >
          {t("loans.paySuccess")}
        </Alert>
      </Snackbar>
    </>
  );
}
