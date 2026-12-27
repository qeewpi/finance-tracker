import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import {
  mountApp,
  openAllSources,
  openBudgets,
  openExpenseForm,
  openMetrics,
} from "./fixtures";

async function assertAccessible(page: Page, viewName: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();

  const serious = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious",
  );

  expect(
    serious.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.map((n) => n.target.join(" ")).slice(0, 3),
    })),
    `${viewName}: accessibility / contrast violations`,
  ).toEqual([]);
}

for (const darkMode of [false, true]) {
  const modeLabel = darkMode ? "dark" : "light";

  test(`Accessibility & contrast audit (${modeLabel})`, async ({ page }) => {
    await mountApp(page, { darkMode });
    await assertAccessible(page, `Home (${modeLabel})`);

    await openMetrics(page);
    await assertAccessible(page, `Metrics (${modeLabel})`);

    await page.getByRole("button", { name: "Back" }).click();
    await page.getByText("Total Balance").waitFor({ state: "visible" });

    await openBudgets(page);
    await page.locator('[data-slot="budget-category-row"]').first().click();
    await assertAccessible(page, `Budgets (${modeLabel})`);

    await page.getByRole("button", { name: /Edit budgets/i }).click();
    await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });
    await assertAccessible(page, `Budget Limits Step 1 (${modeLabel})`);

    await page.getByRole("button", { name: /Edit monthly limit/i }).click();
    await page.getByLabel("Monthly limit").waitFor({ state: "visible" });
    await assertAccessible(page, `Budget Limits Step 2 (${modeLabel})`);

    await page.getByRole("button", { name: "Back" }).click();
    await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByText("Monthly Limit").waitFor({ state: "visible" });
    await page.getByRole("button", { name: "Back" }).click();
    await page.getByText("Total Balance").waitFor({ state: "visible" });

    await openAllSources(page);
    await assertAccessible(page, `Sources (${modeLabel})`);

    await page.getByRole("button", { name: "Back" }).click();
    await page.getByText("Total Balance").waitFor({ state: "visible" });

    await openExpenseForm(page);
    await assertAccessible(page, `Expense Form (${modeLabel})`);
  });
}
