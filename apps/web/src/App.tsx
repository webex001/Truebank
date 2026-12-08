import { Route, Routes } from "react-router";
import { RedirectIfSignedIn, RequireAuth } from "./auth/RequireAuth";
import { AppLayout } from "./components/AppLayout";
import { PageHeader } from "./components/PageHeader";
import { SignInPage } from "./features/auth/SignInPage";
import { SignUpPage } from "./features/auth/SignUpPage";
import { NotFoundPage } from "./NotFoundPage";

// Temporary: the real pages are built in Chapter 13.
function ComingSoon({ title }: { title: string }) {
  return <PageHeader title={title} subtitle="Coming in Chapter 13" />;
}

export function App() {
  return (
    <Routes>
      <Route element={<RedirectIfSignedIn />}>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<ComingSoon title="Dashboard" />} />
          <Route path="accounts" element={<ComingSoon title="Accounts" />} />
          <Route
            path="transactions"
            element={<ComingSoon title="Transactions" />}
          />
          <Route path="transfer" element={<ComingSoon title="Send money" />} />
          <Route path="loans" element={<ComingSoon title="Loans" />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
