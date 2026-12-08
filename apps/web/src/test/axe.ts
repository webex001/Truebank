import axe from "axe-core";
import { expect } from "vitest";

/**
 * Runs axe-core against rendered output and fails with a readable list of WCAG
 * violations. Colour contrast is skipped here because jsdom doesn't compute
 * styles; the Playwright e2e suite checks it in a real browser.
 */
export async function expectNoA11yViolations(container: Element) {
  const results = await axe.run(container, {
    runOnly: {
      type: "tag",
      values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
    },
    rules: { "color-contrast": { enabled: false } },
  });
  const summary = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(" ")).join("\n  ")}`,
  );
  expect(summary, "accessibility violations").toEqual([]);
}
