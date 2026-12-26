import { expect, test } from "@playwright/test";
import {
  mountApp,
  openAllSources,
  openExpenseForm,
  openMetrics,
} from "./fixtures";

test.describe("Visual harmony regression snapshots (Light + Dark)", () => {
  test.beforeEach(({}, testInfo) => {
    // Capture canonical mobile snapshots once per mode to keep repo snapshots lean
    test.skip(
      testInfo.project.name !== "mobile",
      "Golden visual snapshots run on mobile project",
    );
  });

  for (const darkMode of [false, true]) {
    const mode = darkMode ? "dark" : "light";

    test(`Home, Metrics, Sources, Expense Form (${mode})`, async ({ page }) => {
      await mountApp(page, { darkMode });
      await expect(page).toHaveScreenshot(`home-${mode}.png`, { fullPage: true });

      await openMetrics(page);
      await expect(page).toHaveScreenshot(`metrics-${mode}.png`, { fullPage: true });

      await page.getByRole("button", { name: "Back" }).click();
      await page.getByText("Total Balance").waitFor({ state: "visible" });

      await openAllSources(page);
      await expect(page).toHaveScreenshot(`sources-${mode}.png`, { fullPage: true });

      await page.getByRole("button", { name: "Back" }).click();
      await page.getByText("Total Balance").waitFor({ state: "visible" });

      await openExpenseForm(page);
      await expect(page).toHaveScreenshot(`expense-form-${mode}.png`, { fullPage: true });
    });
  }
});
