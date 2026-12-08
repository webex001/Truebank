import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "../../test/axe";
import { gbpAccount, loan } from "../../test/fixtures";
import { renderWithProviders } from "../../test/render";
import { server } from "../../test/server";
import { LoanDetailPage } from "./LoanDetailPage";

const renderPage = () =>
  renderWithProviders(<LoanDetailPage />, {
    route: `/loans/${loan.id}`,
    path: "/loans/:id",
  });

describe("LoanDetailPage", () => {
  it("shows the repayment schedule with each instalment’s status", async () => {
    renderPage();
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByText("Paid")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("Due")).toBeInTheDocument();
    expect(rows[1]).toHaveAttribute("aria-current", "step");
    expect(within(rows[2]!).getByText("Upcoming")).toBeInTheDocument();
  });

  it("pays the next instalment from a GBP account", async () => {
    let body: unknown;
    server.use(
      http.post("/api/loans/:id/repayments", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { loan: { ...loan, paidInstalments: 2 } },
          { status: 201 },
        );
      }),
    );
    const { user } = renderPage();
    await user.click(
      await screen.findByRole("button", { name: "Make a payment" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Pay instalment 2",
    });
    // Only accounts in the loan's currency are offered.
    await user.click(within(dialog).getByLabelText("Pay from"));
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await user.keyboard("{Escape}");

    await user.click(
      within(dialog).getByRole("button", { name: "Pay £202.64" }),
    );
    expect(
      await screen.findByText("Payment received. Thank you."),
    ).toBeInTheDocument();
    expect(body).toEqual({ fromAccountId: gbpAccount.id });
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = renderPage();
    await screen.findByRole("table");
    await expectNoA11yViolations(container);
  });
});
