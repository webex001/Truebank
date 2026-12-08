import SearchIcon from "@mui/icons-material/Search";
import {
  Box,
  Button,
  Card,
  InputAdornment,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { Fragment, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import {
  useAccounts,
  useTransactions,
  type TransactionFilters,
} from "../../api/hooks";
import {
  CATEGORIES,
  TRANSACTION_STATUSES,
  type Category,
  type Transaction,
  type TransactionStatus,
} from "../../api/types";
import { CategoryAvatar } from "../../components/categoryMeta";
import { Money } from "../../components/Money";
import { PageHeader } from "../../components/PageHeader";
import {
  reversedAmountSx,
  TransactionStatusChip,
} from "../../components/TransactionStatusChip";
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from "../../components/StatusViews";
import { VisuallyHidden } from "../../components/VisuallyHidden";
import { useFormat } from "../../lib/format";
import { useDebouncedValue } from "../../lib/useDebouncedValue";

const PAGE_SIZES = [10, 20, 50];

/**
 * Filters live in the URL (?accountId=…&category=…) so a filtered view can be
 * bookmarked or shared, and the browser back button works as expected.
 */
function useFiltersFromUrl() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category");
  const direction = params.get("direction");
  const status = params.get("status");
  const filters: TransactionFilters = {
    accountId: params.get("accountId") ?? undefined,
    category: CATEGORIES.includes(category as Category)
      ? (category as Category)
      : undefined,
    direction:
      direction === "in" || direction === "out" ? direction : undefined,
    status: TRANSACTION_STATUSES.includes(status as TransactionStatus)
      ? (status as TransactionStatus)
      : undefined,
    search: params.get("search") ?? undefined,
    page: Math.max(1, Number(params.get("page")) || 1),
    pageSize: PAGE_SIZES.includes(Number(params.get("pageSize")))
      ? Number(params.get("pageSize"))
      : 20,
  };

  const update = (
    changes: Partial<
      Record<keyof TransactionFilters, string | number | undefined>
    >,
  ) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined || value === "") next.delete(key);
          else next.set(key, String(value));
        }
        // Changing a filter goes back to page 1.
        if (!("page" in changes)) next.delete("page");
        return next;
      },
      { replace: true },
    );
  };
  return { filters, update, clear: () => setParams({}, { replace: true }) };
}

/**
 * Pending payments are shown in their own group at the top, as banking apps
 * do, because they can still change. Without any pending items there are no
 * group headings at all.
 */
function groupByStatus(items: Transaction[]) {
  const pending = items.filter((tx) => tx.status === "PENDING");
  const processed = items.filter((tx) => tx.status !== "PENDING");
  if (pending.length === 0) return [{ key: "all", heading: null, items }];
  return [
    {
      key: "pending",
      heading: "transactions.group.pending" as const,
      items: pending,
    },
    {
      key: "processed",
      heading: "transactions.group.processed" as const,
      items: processed,
    },
  ].filter((g) => g.items.length > 0);
}

export function TransactionsPage() {
  const { t } = useTranslation();
  const format = useFormat();
  const { filters, update, clear } = useFiltersFromUrl();
  const accounts = useAccounts();

  const [searchInput, setSearchInput] = useState(filters.search ?? "");
  const debouncedSearch = useDebouncedValue(searchInput);
  useEffect(() => {
    if ((filters.search ?? "") !== debouncedSearch)
      update({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the debounced text
  }, [debouncedSearch]);

  const transactions = useTransactions(filters);
  const accountName = (id: string) =>
    accounts.data?.find((a) => a.id === id)?.name ?? "";
  const hasFilters = Boolean(
    filters.accountId ||
    filters.category ||
    filters.direction ||
    filters.status ||
    filters.search,
  );

  return (
    <>
      <PageHeader
        title={t("transactions.title")}
        subtitle={t("transactions.subtitle")}
      />

      <Card
        component="section"
        aria-label={t("transactions.filters")}
        sx={{ p: 2, mb: 3 }}
      >
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: {
              xs: "1fr",
              sm: "1fr 1fr",
              lg: "2fr 1.2fr 1.2fr 1fr auto",
            },
            alignItems: "center",
          }}
        >
          <TextField
            label={t("transactions.search")}
            placeholder={t("transactions.searchPlaceholder")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            type="search"
            size="small"
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
          <TextField
            select
            size="small"
            label={t("transactions.account")}
            value={filters.accountId ?? ""}
            onChange={(e) => update({ accountId: e.target.value })}
          >
            <MenuItem value="">{t("transactions.allAccounts")}</MenuItem>
            {accounts.data?.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label={t("transactions.category")}
            value={filters.category ?? ""}
            onChange={(e) => update({ category: e.target.value })}
          >
            <MenuItem value="">{t("transactions.allCategories")}</MenuItem>
            {CATEGORIES.map((c) => (
              <MenuItem key={c} value={c}>
                {t(`categories.${c}`)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label={t("transactions.statusLabel")}
            value={filters.status ?? ""}
            onChange={(e) => update({ status: e.target.value })}
          >
            <MenuItem value="">{t("transactions.allStatuses")}</MenuItem>
            {TRANSACTION_STATUSES.map((st) => (
              <MenuItem key={st} value={st}>
                {t(`transactions.status.${st}`)}
              </MenuItem>
            ))}
          </TextField>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={filters.direction ?? "all"}
            onChange={(_, v: string | null) =>
              v && update({ direction: v === "all" ? undefined : v })
            }
            aria-label={t("transactions.direction")}
          >
            <ToggleButton value="all">{t("transactions.all")}</ToggleButton>
            <ToggleButton value="in">{t("transactions.in")}</ToggleButton>
            <ToggleButton value="out">{t("transactions.out")}</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      </Card>

      <Card>
        {transactions.isPending ? (
          <Box sx={{ p: 2 }}>
            <LoadingBlock height={400} />
          </Box>
        ) : transactions.isError ? (
          <Box sx={{ p: 2 }}>
            <ErrorState
              error={transactions.error}
              onRetry={() => void transactions.refetch()}
            />
          </Box>
        ) : transactions.data.items.length === 0 ? (
          <EmptyState
            message={t("transactions.none")}
            action={
              hasFilters && (
                <Button
                  onClick={() => {
                    setSearchInput("");
                    clear();
                  }}
                >
                  {t("transactions.clearFilters")}
                </Button>
              )
            }
          />
        ) : (
          <>
            <TableContainer
              sx={{
                opacity: transactions.isPlaceholderData ? 0.6 : 1,
                transition: "opacity 150ms",
              }}
            >
              <Table aria-busy={transactions.isFetching}>
                <VisuallyHidden component="caption">
                  {t("transactions.tableCaption")}
                </VisuallyHidden>
                <TableHead>
                  <TableRow>
                    <TableCell
                      sx={{ display: { xs: "none", sm: "table-cell" } }}
                    >
                      {t("transactions.date")}
                    </TableCell>
                    <TableCell>{t("transactions.description")}</TableCell>
                    <TableCell
                      sx={{ display: { xs: "none", md: "table-cell" } }}
                    >
                      {t("transactions.category")}
                    </TableCell>
                    <TableCell
                      sx={{ display: { xs: "none", lg: "table-cell" } }}
                    >
                      {t("transactions.account")}
                    </TableCell>
                    <TableCell
                      sx={{ display: { xs: "none", sm: "table-cell" } }}
                    >
                      {t("transactions.statusLabel")}
                    </TableCell>
                    <TableCell align="right">
                      {t("transactions.amount")}
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groupByStatus(transactions.data.items).map((group) => (
                    <Fragment key={group.key}>
                      {group.heading && (
                        <TableRow>
                          <TableCell
                            component="th"
                            scope="colgroup"
                            colSpan={6}
                            sx={{
                              bgcolor: "action.hover",
                              py: 1,
                              fontWeight: 600,
                              fontSize: "0.8125rem",
                            }}
                          >
                            {t(group.heading)}
                          </TableCell>
                        </TableRow>
                      )}
                      {group.items.map((tx) => (
                        <TableRow key={tx.id} hover>
                          <TableCell
                            sx={{
                              display: { xs: "none", sm: "table-cell" },
                              whiteSpace: "nowrap",
                              color: "text.secondary",
                            }}
                          >
                            {format.date(tx.createdAt)}
                          </TableCell>
                          <TableCell>
                            <Stack
                              direction="row"
                              spacing={1.5}
                              sx={{ alignItems: "center" }}
                            >
                              <CategoryAvatar
                                category={tx.category}
                                size={32}
                              />
                              <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontWeight: 500 }} noWrap>
                                  {tx.counterparty ?? tx.description}
                                </Typography>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  // Wraps on phones, so the table fits the screen without scrolling sideways.
                                  sx={{
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: { xs: "normal", sm: "nowrap" },
                                  }}
                                >
                                  {tx.description}
                                  <Box
                                    component="span"
                                    sx={{ display: { sm: "none" } }}
                                  >
                                    {" · "}
                                    {format.date(tx.createdAt)}
                                  </Box>
                                </Typography>
                                {/* Phones have no Status column, so the badge sits here instead. */}
                                <Box sx={{ display: { sm: "none" }, mt: 0.5 }}>
                                  <TransactionStatusChip status={tx.status} />
                                </Box>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell
                            sx={{ display: { xs: "none", md: "table-cell" } }}
                          >
                            {t(`categories.${tx.category}`)}
                          </TableCell>
                          <TableCell
                            sx={{
                              display: { xs: "none", lg: "table-cell" },
                              color: "text.secondary",
                            }}
                          >
                            {accountName(tx.accountId)}
                          </TableCell>
                          <TableCell
                            sx={{ display: { xs: "none", sm: "table-cell" } }}
                          >
                            <TransactionStatusChip status={tx.status} />
                          </TableCell>
                          <TableCell align="right">
                            <Money
                              minor={tx.amountMinor}
                              currency={tx.currency}
                              signed
                              sx={
                                tx.status === "REVERSED"
                                  ? reversedAmountSx
                                  : undefined
                              }
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </Fragment>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={transactions.data.total}
              page={filters.page - 1}
              rowsPerPage={filters.pageSize}
              rowsPerPageOptions={PAGE_SIZES}
              onPageChange={(_, page) => update({ page: page + 1 })}
              onRowsPerPageChange={(e) =>
                update({ pageSize: Number(e.target.value) })
              }
              labelRowsPerPage={t("transactions.rowsPerPage")}
              labelDisplayedRows={({ from, to, count }) =>
                t("transactions.displayedRows", { from, to, count })
              }
            />
          </>
        )}
      </Card>
    </>
  );
}
