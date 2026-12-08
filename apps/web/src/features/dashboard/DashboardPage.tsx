import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import {
  Box,
  Button,
  Card,
  CardContent,
  LinearProgress,
  Link,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link as RouterLink } from "react-router";
import {
  useAccounts,
  useDashboard,
  useLoans,
  useTransactions,
} from "../../api/hooks";
import type { Currency } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { PageHeader } from "../../components/PageHeader";
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from "../../components/StatusViews";
import { useFormat } from "../../lib/format";
import { TransactionList } from "../transactions/TransactionList";
import { CashflowChart } from "./CashflowChart";
import { SpendingChart } from "./SpendingChart";

function Section({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = `section-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <Card component="section" aria-labelledby={id} sx={{ height: "100%" }}>
      <CardContent sx={{ p: 3 }}>
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            alignItems: "baseline",
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="h2" id={id}>
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          {action}
        </Stack>
        {children}
      </CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const format = useFormat();
  const [currency, setCurrency] = useState<Currency>("GBP");

  const accounts = useAccounts();
  const dashboard = useDashboard(currency);
  const recent = useTransactions({ page: 1, pageSize: 6 });
  const loans = useLoans();

  const currencies = [
    ...new Set(accounts.data?.map((a) => a.currency) ?? ["GBP"]),
  ]
    .sort()
    .reverse() as Currency[];
  const total = dashboard.data?.totals.find((tot) => tot.currency === currency);
  const activeLoan = loans.data?.find((l) => l.status === "ACTIVE");

  return (
    <>
      <PageHeader
        title={t("dashboard.greeting", { name: user?.firstName ?? "" })}
        documentTitle={t("dashboard.title")}
        subtitle={t("dashboard.subtitle")}
        actions={
          currencies.length > 1 && (
            <ToggleButtonGroup
              exclusive
              size="small"
              value={currency}
              onChange={(_, c: Currency | null) => c && setCurrency(c)}
              aria-label={t("dashboard.currency")}
            >
              {currencies.map((c) => (
                <ToggleButton key={c} value={c} sx={{ px: 2 }}>
                  {c}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )
        }
      />

      <Box
        sx={{
          display: "grid",
          gap: 3,
          gridTemplateColumns: { xs: "1fr", lg: "1.4fr 1fr" },
        }}
      >
        {/* Balance hero */}
        <Card
          component="section"
          aria-labelledby="total-balance"
          sx={{
            color: "#fff",
            border: 0,
            background:
              "linear-gradient(135deg, #0B3D5C 0%, #0E5A6E 55%, #0E7C66 100%)",
          }}
        >
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography
              id="total-balance"
              sx={{ opacity: 0.85, fontWeight: 500 }}
            >
              {t("dashboard.totalBalance")}
            </Typography>
            {dashboard.isPending ? (
              <LoadingBlock height={56} />
            ) : dashboard.isError ? (
              <ErrorState
                error={dashboard.error}
                onRetry={() => void dashboard.refetch()}
              />
            ) : (
              <>
                <Typography
                  variant="amount"
                  component="p"
                  aria-live="polite"
                  sx={{
                    fontSize: { xs: "2.25rem", sm: "2.75rem" },
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    my: 0.5,
                  }}
                >
                  {format.money(total?.balanceMinor ?? 0, currency)}
                </Typography>
                <Typography sx={{ opacity: 0.85 }}>
                  {total?.accountCount === 1
                    ? t("dashboard.oneAccount")
                    : t("dashboard.manyAccounts", {
                        count: total?.accountCount ?? 0,
                      })}
                  {total && total.pendingMinor < 0 && (
                    <>
                      {" · "}
                      {t("dashboard.pendingHeld", {
                        amount: format.money(-total.pendingMinor, currency),
                      })}
                    </>
                  )}
                </Typography>
              </>
            )}
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ mt: 3, flexWrap: "wrap", rowGap: 1.5 }}
            >
              <Button
                component={RouterLink}
                to="/transfer"
                variant="contained"
                startIcon={<SendOutlinedIcon />}
                sx={{
                  bgcolor: "#fff",
                  color: "primary.main",
                  "&:hover": { bgcolor: "#E6F2F0" },
                }}
              >
                {t("nav.transfer")}
              </Button>
              <Button
                component={RouterLink}
                to="/accounts"
                variant="outlined"
                sx={{
                  color: "#fff",
                  borderColor: "rgba(255,255,255,0.6)",
                  "&:hover": { borderColor: "#fff" },
                }}
              >
                {t("nav.accounts")}
              </Button>
            </Stack>
          </CardContent>
        </Card>

        {/* Loan snapshot */}
        <Section title={t("nav.loans")}>
          {loans.isPending ? (
            <LoadingBlock height={80} />
          ) : loans.isError ? (
            <ErrorState
              error={loans.error}
              onRetry={() => void loans.refetch()}
            />
          ) : activeLoan ? (
            <Stack spacing={1.5}>
              <Typography>
                {t("dashboard.loanSummary", {
                  remaining: format.money(
                    activeLoan.outstandingMinor,
                    activeLoan.currency,
                  ),
                  product: activeLoan.productName,
                })}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={
                  (activeLoan.paidInstalments / activeLoan.termMonths) * 100
                }
                aria-label={t("loans.progressLabel")}
              />
              <Typography variant="body2" color="text.secondary">
                {t("loans.progress", {
                  paid: activeLoan.paidInstalments,
                  total: activeLoan.termMonths,
                })}
              </Typography>
              {activeLoan.nextInstalment && (
                <Typography variant="body2">
                  {t("loans.nextPayment")}:{" "}
                  <strong>
                    {format.money(
                      activeLoan.nextInstalment.totalMinor,
                      activeLoan.currency,
                    )}
                  </strong>
                  {" · "}
                  {t("loans.dueOn", {
                    date: format.date(activeLoan.nextInstalment.dueDate),
                  })}
                </Typography>
              )}
              <Link component={RouterLink} to={`/loans/${activeLoan.id}`}>
                {t("loans.viewSchedule")}
              </Link>
            </Stack>
          ) : (
            <EmptyState message={t("loans.none")} />
          )}
        </Section>

        <Section
          title={t("dashboard.spending")}
          subtitle={t("dashboard.last30Days")}
        >
          {dashboard.isPending ? (
            <LoadingBlock height={200} />
          ) : dashboard.isError ? (
            <ErrorState error={dashboard.error} />
          ) : (
            <SpendingChart
              data={dashboard.data.spendingByCategory}
              currency={currency}
            />
          )}
        </Section>

        <Section
          title={t("dashboard.cashflow")}
          subtitle={t("dashboard.last6Months")}
        >
          {dashboard.isPending ? (
            <LoadingBlock height={260} />
          ) : dashboard.isError ? (
            <ErrorState error={dashboard.error} />
          ) : (
            <CashflowChart data={dashboard.data.cashflow} currency={currency} />
          )}
        </Section>

        <Box sx={{ gridColumn: { lg: "1 / -1" } }}>
          <Section
            title={t("dashboard.recent")}
            action={
              <Button
                component={RouterLink}
                to="/transactions"
                endIcon={<ArrowForwardIcon />}
                size="small"
              >
                {t("dashboard.viewAll")}
              </Button>
            }
          >
            {recent.isPending ? (
              <LoadingBlock height={240} />
            ) : recent.isError ? (
              <ErrorState
                error={recent.error}
                onRetry={() => void recent.refetch()}
              />
            ) : (
              <TransactionList items={recent.data.items} />
            )}
          </Section>
        </Box>
      </Box>
    </>
  );
}
