import CheckIcon from "@mui/icons-material/Check";
import {
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router";
import { useLoans } from "../../api/hooks";
import { PageHeader } from "../../components/PageHeader";
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from "../../components/StatusViews";
import { useFormat } from "../../lib/format";
import { LoanFacts, LoanProgress } from "./LoanSummary";

export function LoansPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const loans = useLoans();

  return (
    <>
      <PageHeader title={t("loans.title")} subtitle={t("loans.subtitle")} />
      {loans.isPending ? (
        <LoadingBlock height={260} />
      ) : loans.isError ? (
        <ErrorState error={loans.error} onRetry={() => void loans.refetch()} />
      ) : loans.data.length === 0 ? (
        <Card>
          <EmptyState message={t("loans.none")} />
        </Card>
      ) : (
        <Stack spacing={3}>
          {loans.data.map((loan) => (
            <Card
              key={loan.id}
              component="article"
              aria-labelledby={`loan-${loan.id}`}
            >
              <CardContent sx={{ p: { xs: 2.5, sm: 3.5 } }}>
                <Stack
                  direction="row"
                  sx={{
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 2,
                  }}
                >
                  <Typography variant="h2" id={`loan-${loan.id}`}>
                    {loan.productName}
                  </Typography>
                  {loan.status === "SETTLED" && (
                    <Chip
                      size="small"
                      color="success"
                      icon={<CheckIcon />}
                      label={t("loans.settled")}
                    />
                  )}
                </Stack>
                <LoanProgress loan={loan} />
                <Divider sx={{ my: 3 }} />
                <LoanFacts loan={loan} />
                {loan.nextInstalment && (
                  <Typography sx={{ mt: 3 }}>
                    {t("loans.nextPayment")}:{" "}
                    <strong>
                      {format.money(
                        loan.nextInstalment.totalMinor,
                        loan.currency,
                      )}
                    </strong>
                    {" · "}
                    {t("loans.dueOn", {
                      date: format.date(loan.nextInstalment.dueDate, "long"),
                    })}
                  </Typography>
                )}
              </CardContent>
              <CardActions sx={{ px: { xs: 2.5, sm: 3.5 }, pb: 3 }}>
                <Button
                  variant="contained"
                  component={RouterLink}
                  to={`/loans/${loan.id}`}
                >
                  {loan.status === "ACTIVE"
                    ? t("loans.makePayment")
                    : t("loans.viewSchedule")}
                </Button>
                {loan.status === "ACTIVE" && (
                  <Button component={RouterLink} to={`/loans/${loan.id}`}>
                    {t("loans.viewSchedule")}
                  </Button>
                )}
              </CardActions>
            </Card>
          ))}
        </Stack>
      )}
    </>
  );
}
