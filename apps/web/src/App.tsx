import { lazy } from "react";
import { Route, Routes } from "react-router";
import { RedirectIfSignedIn, RequireAuth } from "./auth/RequireAuth";
import { AppLayout } from "./components/AppLayout";
import { SignInPage } from "./features/auth/SignInPage";
import { SignUpPage } from "./features/auth/SignUpPage";
import { NotFoundPage } from "./NotFoundPage";

// Each signed-in page is its own chunk, downloaded on first visit. The sign-in
// page stays in the main bundle because it's where most sessions start.
const DashboardPage = lazy(() =>
  import("./features/dashboard/DashboardPage").then((m) => ({
    default: m.DashboardPage,
  })),
);
const AccountsPage = lazy(() =>
  import("./features/accounts/AccountsPage").then((m) => ({
    default: m.AccountsPage,
  })),
);
const TransactionsPage = lazy(() =>
  import("./features/transactions/TransactionsPage").then((m) => ({
    default: m.TransactionsPage,
  })),
);
const TransferPage = lazy(() =>
  import("./features/transfers/TransferPage").then((m) => ({
    default: m.TransferPage,
  })),
);
const LoansPage = lazy(() =>
  import("./features/loans/LoansPage").then((m) => ({ default: m.LoansPage })),
);
const LoanDetailPage = lazy(() =>
  import("./features/loans/LoanDetailPage").then((m) => ({
    default: m.LoanDetailPage,
  })),
);

export function App() {
  return (
    <Routes>
      <Route element={<RedirectIfSignedIn />}>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="transfer" element={<TransferPage />} />
          <Route path="loans" element={<LoansPage />} />
          <Route path="loans/:id" element={<LoanDetailPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
