import { expect, type Page } from "@playwright/test";

/** Seeded demo customers (apps/api/src/seed/seed.ts). Test data only. */
export const DEMO_PASSWORD = "Truebank123!";
export const ALEX = {
  email: "alex@truebank.dev",
  firstName: "Alex",
  fullName: "Alex Morgan",
};
export const SAM = {
  email: "sam@truebank.dev",
  firstName: "Sam",
  fullName: "Sam Patel",
  /** What a payer sees of Sam: last initial only (Confirmation of Payee). */
  maskedName: "Sam P.",
};

export async function signInAsDemo(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Explore the demo account" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: `Hello, ${ALEX.firstName}` }),
  ).toBeVisible();
}

export async function signIn(page: Page, email: string, firstName: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: `Hello, ${firstName}` }),
  ).toBeVisible();
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
}
