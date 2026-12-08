import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { Transaction } from "../../api/types";
import { expectNoA11yViolations } from "../../test/axe";
import * as fx from "../../test/fixtures";
import { renderWithProviders } from "../../test/render";
import { server } from "../../test/server";
import { TransactionsPage } from "./TransactionsPage";

const reversed: Transaction = {
  ...fx.transactions[0]!,
  id: "t-3",
  amountMinor: -40_00,
  description: "Card payment, Shell",
  counterparty: "Shell",
  category: "TRANSPORT",
  status: "REVERSED",
  settledAt: "2026-12-06T12:00:00.000Z",
  createdAt: "2026-12-05T09:00:00.000Z",
};

function serveTransactions(items: Transaction[]) {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get("/api/transactions", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        items,
        total: items.length,
        page: 1,
        pageSize: 20,
      });
    }),
  );
  return requests;
}

describe("TransactionsPage", () => {
  it("groups pending payments at the top, under their own heading", async () => {
    serveTransactions([...fx.transactions, reversed]);
    renderWithProviders(<TransactionsPage />);
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    const text = rows.map((r) => r.textContent ?? "");

    const pendingHeading = text.findIndex((t) => t === "Pending");
    const processedHeading = text.findIndex((t) => t === "Processed");
    expect(pendingHeading).toBeGreaterThan(0);
    expect(processedHeading).toBeGreaterThan(pendingHeading);
    expect(text.findIndex((t) => t.includes("Tesco"))).toBe(pendingHeading + 1);
    expect(
      text.findIndex((t) => t.includes("Cardiff Tech Ltd")),
    ).toBeGreaterThan(processedHeading);
    expect(
      within(table).getByRole("columnheader", { name: "Pending" }),
    ).toHaveAttribute("scope", "colgroup");
  });

  it("has no group headings when nothing is pending", async () => {
    serveTransactions([fx.transactions[1]!, reversed]);
    renderWithProviders(<TransactionsPage />);
    const table = await screen.findByRole("table");
    await within(table).findByText("Cardiff Tech Ltd");
    expect(
      within(table).queryByRole("columnheader", { name: "Pending" }),
    ).not.toBeInTheDocument();
    expect(
      within(table).queryByRole("columnheader", { name: "Processed" }),
    ).not.toBeInTheDocument();
  });

  /** The text of a row's cell in the Status column. */
  async function statusOf(merchant: string) {
    const table = await screen.findByRole("table");
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    const row = (await within(table).findByText(merchant)).closest("tr")!;
    return within(row).getAllByRole("cell")[headers.indexOf("Status")]!
      .textContent;
  }

  it("shows every transaction’s status in its own column", async () => {
    serveTransactions([...fx.transactions, reversed]);
    renderWithProviders(<TransactionsPage />);
    expect(await statusOf("Tesco")).toBe("Pending");
    expect(await statusOf("Cardiff Tech Ltd")).toBe("Completed");
    expect(await statusOf("Shell")).toBe("Reversed");
  });

  it("strikes through the amount of a reversed payment", async () => {
    serveTransactions([reversed]);
    renderWithProviders(<TransactionsPage />);
    const row = (await screen.findByText("Shell")).closest("tr")!;
    expect(within(row).getByText("-£40.00")).toHaveStyle({
      textDecoration: "line-through",
    });
  });

  it("filters by status, keeping the filter in the URL query sent to the API", async () => {
    const requests = serveTransactions(fx.transactions);
    const { user } = renderWithProviders(<TransactionsPage />);
    await screen.findByRole("table");

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Pending" }));

    await screen.findByRole("combobox", { name: "Status" });
    expect(requests.at(-1)?.get("status")).toBe("PENDING");
  });

  it("reads the status filter from the URL", async () => {
    const requests = serveTransactions([fx.transactions[0]!]);
    renderWithProviders(<TransactionsPage />, { route: "/?status=REVERSED" });
    await screen.findByRole("table");
    expect(requests[0]?.get("status")).toBe("REVERSED");
  });

  it("has no detectable accessibility violations", async () => {
    serveTransactions([...fx.transactions, reversed]);
    const { container } = renderWithProviders(<TransactionsPage />);
    await screen.findByText("Shell");
    await expectNoA11yViolations(container);
  });
});
