import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, toQuery } from "./client";
import type {
  Account,
  Category,
  Currency,
  Dashboard,
  Loan,
  LoanDetail,
  Recipient,
  Transfer,
  TransferRequest,
  TransactionPage,
  TransactionStatus,
} from "./types";

export interface TransactionFilters {
  accountId?: string;
  category?: Category;
  direction?: "in" | "out";
  status?: TransactionStatus;
  search?: string;
  page: number;
  pageSize: number;
}

/** Central query keys so invalidation stays consistent. */
export const queryKeys = {
  me: ["me"] as const,
  accounts: ["accounts"] as const,
  dashboard: (currency: Currency) => ["dashboard", currency] as const,
  transactions: (filters: TransactionFilters) =>
    ["transactions", filters] as const,
  loans: ["loans"] as const,
  loan: (id: string) => ["loans", id] as const,
};

/** Everything that changes when money moves. */
export const moneyMovementKeys = [
  ["accounts"],
  ["dashboard"],
  ["transactions"],
  ["loans"],
];

export function useAccounts() {
  return useQuery({
    queryKey: queryKeys.accounts,
    queryFn: ({ signal }) =>
      api<{ accounts: Account[] }>("/accounts", { signal }).then(
        (r) => r.accounts,
      ),
  });
}

export function useDashboard(currency: Currency) {
  return useQuery({
    queryKey: queryKeys.dashboard(currency),
    queryFn: ({ signal }) =>
      api<Dashboard>(`/dashboard${toQuery({ currency })}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: queryKeys.transactions(filters),
    queryFn: ({ signal }) =>
      api<TransactionPage>(`/transactions${toQuery({ ...filters })}`, {
        signal,
      }),
    // Keep showing the current page while the next one loads (no layout jump).
    placeholderData: keepPreviousData,
  });
}

export function useLoans() {
  return useQuery({
    queryKey: queryKeys.loans,
    queryFn: ({ signal }) =>
      api<{ loans: Loan[] }>("/loans", { signal }).then((r) => r.loans),
  });
}

export function useLoan(id: string) {
  return useQuery({
    queryKey: queryKeys.loan(id),
    queryFn: ({ signal }) =>
      api<{ loan: LoanDetail }>(`/loans/${id}`, { signal }).then((r) => r.loan),
  });
}

export function useRecipientLookup() {
  return useMutation({
    mutationFn: (email: string) =>
      api<Recipient>(`/recipients/lookup${toQuery({ email })}`),
  });
}

function useInvalidateMoney() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      moneyMovementKeys.map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export function useSendTransfer() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (body: TransferRequest) =>
      api<{ transfer: Transfer }>("/transfers", { body }).then(
        (r) => r.transfer,
      ),
    onSuccess: invalidate,
  });
}

export function useRepayLoan(loanId: string) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: (fromAccountId: string) =>
      api<{ loan: LoanDetail }>(`/loans/${loanId}/repayments`, {
        body: { fromAccountId },
      }).then((r) => r.loan),
    onSuccess: async (loan) => {
      queryClient.setQueryData(queryKeys.loan(loanId), loan);
      await invalidate();
    },
  });
}
