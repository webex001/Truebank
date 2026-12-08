import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signInAsDemo } from "./helpers";

/**
 * Automated WCAG 2.2 AA checks in a real browser (so, unlike the jsdom unit
 * tests, colour contrast is checked too). Automated tools catch roughly a third
 * of issues; keyboard and screen reader checks are still done by hand.
 */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectAccessible(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const summary = results.violations.map(
    (v) =>
      `${v.id}: ${v.help}\n${v.nodes.map((n) => `    ${n.target.join(" ")}: ${n.failureSummary ?? ""}`).join("\n")}`,
  );
  expect(summary).toEqual([]);
}

test("sign-in page", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectAccessible(page);
});

test("sign-up page", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectAccessible(page);
});

for (const [name, path] of [
  ["dashboard", "/"],
  ["accounts", "/accounts"],
  ["transactions", "/transactions"],
  ["send money", "/transfer"],
  ["loans", "/loans"],
] as const) {
  test(`${name} page`, async ({ page }) => {
    await signInAsDemo(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Wait for data to replace loading skeletons.
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expectAccessible(page);
  });
}

test("keyboard users can skip straight to the content", async ({ page }) => {
  await signInAsDemo(page);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
});
