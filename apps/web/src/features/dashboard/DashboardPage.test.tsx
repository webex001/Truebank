import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "../../test/axe";
import { renderWithProviders } from "../../test/render";
import { server } from "../../test/server";
import { DashboardPage } from "./DashboardPage";

describe("DashboardPage", () => {
  it("greets the user and shows the total balance for the chosen currency", async () => {
    const { user } = renderWithProviders(<DashboardPage />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Hello, Alex" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("£1,000.00")).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "EUR" }));
    expect(await screen.findByText("€200.00")).toBeInTheDocument();
  });

  it("lists spending by category with amounts and percentages", async () => {
    renderWithProviders(<DashboardPage />);
    const spending = await screen.findByRole("region", {
      name: "Spending by category",
    });
    expect(await within(spending).findByText("Bills")).toBeInTheDocument();
    expect(within(spending).getByText("(75%)")).toBeInTheDocument();
  });

  it("gives screen reader users the cash-flow chart as a table", async () => {
    renderWithProviders(<DashboardPage />);
    const table = await screen.findByRole("table", {
      name: /Money in and out/,
    });
    expect(within(table).getAllByRole("row")).toHaveLength(7); // header + 6 months
  });

  it("shows recent transactions with signed amounts", async () => {
    renderWithProviders(<DashboardPage />);
    const recent = await screen.findByRole("region", {
      name: "Recent transactions",
    });
    expect(await within(recent).findByText("Tesco")).toBeInTheDocument();
    expect(within(recent).getByText("-£12.30")).toBeInTheDocument();
    expect(within(recent).getByText("+£2,850.00")).toBeInTheDocument();
  });

  it("says how much is held for pending payments and labels pending transactions", async () => {
    renderWithProviders(<DashboardPage />);
    expect(
      await screen.findByText(/£12\.30 held for pending payments/),
    ).toBeInTheDocument();
    const recent = await screen.findByRole("region", {
      name: "Recent transactions",
    });
    const tesco = (await within(recent).findByText("Tesco")).closest("li")!;
    expect(within(tesco).getByText("Pending")).toBeInTheDocument();
    const salary = within(recent).getByText("Cardiff Tech Ltd").closest("li")!;
    expect(within(salary).queryByText("Pending")).not.toBeInTheDocument();
  });

  it("shows an error with a retry button if the summary fails to load", async () => {
    server.use(
      http.get("/api/dashboard", () =>
        HttpResponse.json(
          { error: { code: "X", message: "x" } },
          { status: 500 },
        ),
      ),
    );
    renderWithProviders(<DashboardPage />);
    expect(
      (await screen.findAllByText("We couldn’t load this information.")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Try again" }).length,
    ).toBeGreaterThan(0);
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = renderWithProviders(<DashboardPage />);
    await screen.findByText("Tesco");
    await expectNoA11yViolations(container);
  });
});
