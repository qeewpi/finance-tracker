import { expect, test, type Page } from "@playwright/test";
import { mountApp, openBudgets, openExpenseForm, openMetrics } from "./fixtures";

const ALLOWED_FONT_SIZES = [12, 14, 16, 24, 30, 36];
const ALLOWED_FONT_WEIGHTS = [400, 500, 600];

async function assertTypographyScale(page: Page, viewName: string) {
  const result = await page.evaluate(
    ({ allowedSizes, allowedWeights }) => {
      const sizeViolations: string[] = [];
      const weightViolations: string[] = [];
      const tabularViolations: string[] = [];

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const checked = new Set<Element>();

      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent?.trim();
        if (!text) continue;
        const el = node.parentElement;
        if (!el || checked.has(el)) continue;
        checked.add(el);

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        // Skip sr-only text
        if (rect.width <= 1 && rect.height <= 1) continue;

        const fontSize = parseFloat(style.fontSize);
        const matchesSize = allowedSizes.some((s) => Math.abs(fontSize - s) <= 0.6);
        if (!matchesSize) {
          sizeViolations.push(`"${text.slice(0, 24)}": ${fontSize}px`);
        }

        const fontWeight = parseInt(style.fontWeight, 10);
        if (!allowedWeights.includes(fontWeight)) {
          weightViolations.push(`"${text.slice(0, 24)}": weight ${fontWeight}`);
        }

        if (text.includes("₱") && !el.closest('[data-slot="currency-input"]')) {
          const fvn = style.fontVariantNumeric;
          if (!fvn.includes("tabular-nums")) {
            tabularViolations.push(`"${text.slice(0, 24)}": fontVariantNumeric=${fvn}`);
          }
        }
      }

      const heroSize = (() => {
        const el = document.querySelector('[data-slot="metric-amount"][data-size="hero"]');
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      })();
      const metricSize = (() => {
        const el = document.querySelector('[data-slot="metric-amount"][data-size="default"]');
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      })();
      const pageTitleSize = (() => {
        const el = document.querySelector('[data-slot="page-header"] h1');
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      })();
      const cardTitleSize = (() => {
        const el = document.querySelector('[data-slot="card-title"]');
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      })();

      return {
        sizeViolations,
        weightViolations,
        tabularViolations,
        heroSize,
        metricSize,
        pageTitleSize,
        cardTitleSize,
      };
    },
    { allowedSizes: ALLOWED_FONT_SIZES, allowedWeights: ALLOWED_FONT_WEIGHTS },
  );

  expect(result.sizeViolations, `${viewName}: off-scale font sizes`).toEqual([]);
  expect(result.weightViolations, `${viewName}: disallowed font weights`).toEqual([]);
  expect(result.tabularViolations, `${viewName}: ₱ figures missing tabular-nums`).toEqual([]);

  // Strict typography hierarchy assertions
  if (result.heroSize && result.metricSize) {
    expect(result.heroSize).toBeGreaterThan(result.metricSize);
  }
  if (result.metricSize && result.pageTitleSize) {
    expect(result.metricSize).toBeGreaterThan(result.pageTitleSize);
  }
  if (result.pageTitleSize && result.cardTitleSize) {
    expect(result.pageTitleSize).toBeGreaterThan(result.cardTitleSize);
  }
}

test("Typography scale, weights, hierarchy, and tabular numerals hold across views", async ({
  page,
}) => {
  await mountApp(page);
  await assertTypographyScale(page, "Home");

  await openMetrics(page);
  await assertTypographyScale(page, "Metrics");

  await page.getByRole("button", { name: "Back" }).click();
  await page.getByText("Total Balance").waitFor({ state: "visible" });

  await openBudgets(page);
  await page.locator('[data-slot="budget-category-row"]').first().click();
  await assertTypographyScale(page, "Budgets");

  await page.getByRole("button", { name: /Edit budgets/i }).click();
  await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });
  await assertTypographyScale(page, "Budget Limits Step 1");

  await page.getByRole("button", { name: /Edit monthly limit/i }).click();
  await page.getByLabel("Monthly limit").waitFor({ state: "visible" });
  await assertTypographyScale(page, "Budget Limits Step 2");

  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByText("Monthly Limit").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByText("Total Balance").waitFor({ state: "visible" });

  await openExpenseForm(page);
  await assertTypographyScale(page, "Expense Form");
});
