import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "../../test/axe";
import { renderWithProviders } from "../../test/render";
import { AccountsPage } from "./AccountsPage";

describe("AccountsPage", () => {
  it("shows the available balance, the settled balance and what is pending", async () => {
    renderWithProviders(<AccountsPage />);
    const card = await screen.findByRole("article", {
      name: "Everyday Account",
    });
    expect(within(card).getByText("Available balance")).toBeInTheDocument();
    expect(within(card).getByText("£1,000.00")).toBeInTheDocument();

    const terms = within(card)
      .getAllByRole("term")
      .map((t) => t.textContent);
    const values = within(card)
      .getAllByRole("definition")
      .map((d) => d.textContent);
    expect(values[terms.indexOf("Balance")]).toBe("£1,012.30");
    expect(values[terms.indexOf("Pending")]).toBe("-£12.30");
  });

  it("leaves out the breakdown when nothing is pending", async () => {
    renderWithProviders(<AccountsPage />);
    const card = await screen.findByRole("article", { name: "Euro Account" });
    const terms = within(card)
      .getAllByRole("term")
      .map((t) => t.textContent);
    expect(terms).not.toContain("Pending");
    expect(terms).not.toContain("Balance");
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = renderWithProviders(<AccountsPage />);
    await screen.findByRole("article", { name: "Everyday Account" });
    await expectNoA11yViolations(container);
  });
});
