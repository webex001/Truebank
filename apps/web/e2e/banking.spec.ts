import { expect, test } from "@playwright/test";
import { ALEX, SAM, signIn, signInAsDemo, signOut } from "./helpers";

test("signed-out visitors are sent to sign in, then returned to where they were going", async ({
  page,
}) => {
  await page.goto("/transactions?category=GROCERIES");
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.getByRole("button", { name: "Explore the demo account" }).click();
  await expect(page).toHaveURL(/\/transactions\?category=GROCERIES$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Transactions" }),
  ).toBeVisible();
});

test("dashboard shows balances, spending and recent activity", async ({
  page,
}) => {
  await signInAsDemo(page);
  await expect(page.getByText("Total balance")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Spending by category" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Recent transactions" })
      .getByRole("listitem")
      .first(),
  ).toBeVisible();
});

test("a payment leaves one customer and arrives with the other", async ({
  page,
}) => {
  // A unique amount makes this run's transaction easy to find.
  const pence = 100 + Math.floor(Math.random() * 899);
  const amount = `1.${String(pence).slice(-2)}`;
  const shown = `£${amount}`;

  await signInAsDemo(page);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Send money" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Send money" }),
  ).toBeVisible();

  await page.getByLabel("Recipient’s email").fill(SAM.email);
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText(`You’re paying ${SAM.maskedName}`)).toBeVisible();
  await page.getByLabel("Amount").fill(amount);
  await page.getByLabel("Reference (optional)").fill("E2E test");
  await page.getByRole("button", { name: "Review payment" }).click();

  const dialog = page.getByRole("dialog", { name: "Confirm payment" });
  await dialog.getByRole("button", { name: `Send ${shown}` }).click();
  await expect(
    page.getByRole("heading", { name: "Payment sent" }),
  ).toBeVisible();
  await expect(
    page.getByText(`${shown} has been sent to ${SAM.maskedName}`),
  ).toBeVisible();

  await page.getByRole("link", { name: "View transactions" }).click();
  // Transfers between Truebank customers are instant: never pending.
  const sent = page
    .getByRole("table")
    .getByRole("row")
    .filter({ hasText: `-${shown}` });
  // The payer only ever sees the payee's last initial.
  await expect(sent).toContainText(SAM.maskedName);
  await expect(sent).not.toContainText(SAM.fullName);
  await expect(sent).not.toContainText("Pending");

  await signOut(page);
  await signIn(page, SAM.email, SAM.firstName);
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Transactions" })
    .click();
  const received = page
    .getByRole("table")
    .getByRole("row")
    .filter({ hasText: `+${shown}` });
  await expect(received).toContainText(ALEX.fullName);
});

test("the dashboard updates live when money arrives", async ({
  page,
  browser,
}) => {
  await signIn(page, SAM.email, SAM.firstName);
  await expect(page.getByText("Live updates on")).toBeVisible();

  // Alex pays Sam from a second, independent browser session.
  const alex = await browser.newPage();
  await signInAsDemo(alex);
  const accounts = await alex.request.get("/api/accounts");
  const gbp = (await accounts.json()).accounts.find(
    (a: { currency: string }) => a.currency === "GBP",
  );
  const res = await alex.request.post("/api/transfers", {
    data: {
      fromAccountId: gbp.id,
      recipientEmail: SAM.email,
      amountMinor: 321,
      reference: "Live test",
      idempotencyKey: crypto.randomUUID(),
    },
  });
  expect(res.status()).toBe(201);
  await alex.close();

  // Sam's open dashboard shows the notification without a reload.
  await expect(
    page.getByRole("status").filter({ hasText: `${ALEX.fullName}: +£3.21` }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Recent transactions" }),
  ).toContainText("+£3.21");
});

test("filters live in the URL", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/transactions");
  await page.getByLabel("Category").click();
  await page.getByRole("option", { name: "Groceries" }).click();
  await expect(page).toHaveURL(/category=GROCERIES/);
  // Data rows only: group headings ("Pending") are header cells, not cells.
  const rows = page
    .getByRole("table")
    .getByRole("row")
    .filter({ has: page.getByRole("cell") });
  await expect(rows.first()).toContainText("Groceries");
});

test("card payments show as pending until they settle", async ({ page }) => {
  await signInAsDemo(page);
  // The seed leaves the two latest card payments pending (see seed.ts).
  await expect(
    page.getByText(/£30\.25 held for pending payments/),
  ).toBeVisible();

  await page.goto("/transactions");
  const table = page.getByRole("table");
  await expect(
    table.getByRole("columnheader", { name: "Pending", exact: true }),
  ).toBeVisible();
  await expect(
    table.getByRole("row").filter({ hasText: "Pret A Manger" }).first(),
  ).toContainText("Pending");

  await page.getByLabel("Status").click();
  await page.getByRole("option", { name: "Pending" }).click();
  await expect(page).toHaveURL(/status=PENDING/);
  const rows = table.getByRole("row").filter({ has: page.getByRole("cell") });
  await expect(rows).toHaveCount(2);

  await page.goto("/accounts");
  const everyday = page.getByRole("article", { name: "Everyday Account" });
  await expect(everyday.getByText("Available balance")).toBeVisible();
  await expect(
    everyday.getByRole("definition").filter({ hasText: "-£30.25" }),
  ).toBeVisible();
});

test("repays the next loan instalment", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/loans");
  await page.getByRole("link", { name: "Make a payment" }).click();
  const before = await page
    .getByText(/of 36 payments made/)
    .first()
    .innerText();
  const paidBefore = Number(before.split(" ")[0]);

  await page.getByRole("button", { name: "Make a payment" }).click();
  const dialog = page.getByRole("dialog", { name: /Pay instalment/ });
  await dialog.getByRole("button", { name: /^Pay £/ }).click();
  await expect(page.getByText("Payment received. Thank you.")).toBeVisible();
  await expect(
    page.getByText(`${paidBefore + 1} of 36 payments made`).first(),
  ).toBeVisible();
});

test("switches to Welsh and remembers the choice", async ({ page }) => {
  await signInAsDemo(page);
  await page.getByRole("button", { name: "Cymraeg" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Helo, Alex" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "cy");
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Helo, Alex" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "English" }).click();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("navigates with the menu drawer", async ({ page }) => {
    await signInAsDemo(page);
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page.getByRole("link", { name: "Loans" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Loans" }),
    ).toBeVisible();
    // Focus moves to the new page heading for screen reader users.
    await expect(
      page.getByRole("heading", { level: 1, name: "Loans" }),
    ).toBeFocused();
  });
});
