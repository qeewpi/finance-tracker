import { expect, test } from "@playwright/test";
import { mountApp, openBudgets, openExpenseForm, openMetrics } from "./fixtures";

test.describe("Niche UX Quirks Regression Suite (docs/UI_QUIRKS.md)", () => {
  test("Q-01: Enter inside Expense Form inputs blurs input and does NOT submit", async ({
    page,
  }) => {
    await mountApp(page);
    await openExpenseForm(page);

    const amountInput = page.getByLabel("Amount");
    await amountInput.fill("250");
    await amountInput.press("Enter");

    const isFocused = await amountInput.evaluate(
      (el) => document.activeElement === el,
    );
    expect(isFocused).toBe(false);

    const submitCalls = await page.evaluate(() => {
      const calls = (window as unknown as { __gasCalls?: Array<{ fn: string }> })
        .__gasCalls ?? [];
      return calls.filter(
        (c) => c.fn === "addExpenseEntry" || c.fn === "updateExpenseEntry",
      ).length;
    });
    expect(submitCalls).toBe(0);
  });

  test("Q-02: Empty unfocused time input hides browser --:-- -- mask and shows clean Optional label", async ({
    page,
  }) => {
    await mountApp(page);
    await openExpenseForm(page);

    await page.getByRole("button", { name: /More details/i }).click();
    const timeInput = page.locator('input[type="time"].masked-time');
    await timeInput.waitFor({ state: "visible" });

    const timePlaceholder = timeInput.locator("..").getByText("Optional", { exact: true });
    await expect(timeInput).toHaveClass(/is-empty/);
    await expect(timePlaceholder).toBeVisible();

    const color = await timeInput.evaluate((el) => getComputedStyle(el).color);
    expect(color).toBe("rgba(0, 0, 0, 0)");

    await timeInput.focus();
    await expect(timePlaceholder).toBeHidden();
  });

  test("Q-03: CollapsiblePanel expansion does not clip BreakdownStatItem inside Metrics card", async ({
    page,
  }) => {
    await mountApp(page);
    await openMetrics(page);

    const showMoreBtn = page.getByRole("button", { name: /Show \d+ more/i });
    await showMoreBtn.waitFor({ state: "visible" });
    await showMoreBtn.click();

    await expect(page.getByRole("button", { name: /Show less/i })).toBeVisible();

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const violations: string[] = [];
          for (const item of document.querySelectorAll('[data-slot="breakdown-stat-item"]')) {
            const card = item.closest('[data-slot="card"]');
            const panel = item.closest('[data-slot="collapsible-panel"]');
            const ir = item.getBoundingClientRect();
            if (ir.width === 0 || ir.height === 0) continue;
            for (const container of [card, panel]) {
              if (!container) continue;
              const cr = container.getBoundingClientRect();
              if (
                ir.left < cr.left - 1 ||
                ir.right > cr.right + 1 ||
                ir.top < cr.top - 1 ||
                ir.bottom > cr.bottom + 1
              ) {
                violations.push(
                  `item(${ir.left.toFixed(0)},${ir.top.toFixed(0)}..${ir.right.toFixed(0)},${ir.bottom.toFixed(0)}) outside ${container.getAttribute("data-slot")}(${cr.left.toFixed(0)},${cr.top.toFixed(0)}..${cr.right.toFixed(0)},${cr.bottom.toFixed(0)})`,
                );
              }
            }
          }
          return violations;
        }),
      )
      .toEqual([]);
  });

  test("Q-08: Base UI Dialog portal stacks cleanly above sticky PageHeader (#root isolation)", async ({
    page,
  }) => {
    await mountApp(page);

    const rootIsolation = await page.evaluate(() => {
      const root = document.getElementById("root");
      return root ? getComputedStyle(root).isolation : null;
    });
    expect(rootIsolation).toBe("isolate");

    // Open an existing transaction and open its Options dialog
    await page.locator('[data-slot="transaction-row"]').first().click();
    await page.getByRole("button", { name: "More options" }).click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await dialog.waitFor({ state: "visible" });

    // Confirm the center of the dialog receives pointer hits (not blocked by sticky header)
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      const topElIsInsideDialog = await page.evaluate(
        ({ x, y }) => {
          const hit = document.elementFromPoint(x, y);
          return Boolean(hit && hit.closest('[data-slot="dialog-content"]'));
        },
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      );
      expect(topElIsInsideDialog).toBe(true);
    }
  });

  test("Q-14 & Q-16: Single secondary header action is direct (no overflow menu) and matching preset chip highlights active", async ({
    page,
  }) => {
    await mountApp(page);
    await openBudgets(page);

    await page.getByRole("button", { name: /Edit budgets/i }).click();
    await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });

    // Edit Household Items (mock limit is 2000, matching the ₱2,000 preset chip)
    await page.getByRole("button", { name: /Household Items/i }).click();
    await page.getByLabel("Monthly limit").waitFor({ state: "visible" });

    // Q-14: Direct Clear cap icon button in PageHeader (no single-item More options menu)
    await expect(page.getByRole("button", { name: "Clear cap" })).toBeVisible();
    await expect(page.getByRole("button", { name: "More options" })).toHaveCount(0);

    // Q-16: Matching preset chip (₱2,000) renders with active foreground background
    const activePreset = page.getByRole("button", { name: "₱2,000" });
    const inactivePreset = page.getByRole("button", { name: "₱1,000" });
    const [activeBg, inactiveBg] = await Promise.all([
      activePreset.evaluate((el) => getComputedStyle(el).backgroundColor),
      inactivePreset.evaluate((el) => getComputedStyle(el).backgroundColor),
    ]);
    expect(activeBg).not.toBe(inactiveBg);
  });

  test("Cold-start skeleton preserves .dark on <html> when storage is empty (iOS standalone)", async ({
    page,
  }) => {
    await page.route("**/src/app.html", async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await route.fulfill({
        response,
        body: body.replace('<html lang="en">', '<html lang="en" class="dark">'),
      });
    });

    await page.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();

      const makeRunner = () => {
        const proxy: Record<string, unknown> = {
          withSuccessHandler: () => makeRunner(),
          withFailureHandler: () => makeRunner(),
          // Intentionally never resolve so the skeleton loader remains visible
          getHomeDashboardData: () => {},
          getAppBootstrapData: () => {},
        };
        return proxy;
      };
      (window as unknown as { google: unknown }).google = {
        script: { run: makeRunner() },
      };
    });

    await page.goto("/src/app.html");
    await page.locator('[data-slot="skeleton"]').first().waitFor({ state: "visible" });

    const isDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark"),
    );
    expect(isDark).toBe(true);
  });

  test("Source uses branded Select backed by Sources and Store / Platform snaps aliases canonically", async ({
    page,
  }) => {
    await mountApp(page);
    await openExpenseForm(page);

    const sourceTrigger = page.getByRole("combobox", { name: "Source" });
    await expect(sourceTrigger).toBeVisible();
    await sourceTrigger.click();
    await expect(page.getByRole("option", { name: /MariBank.*Spendable/i })).toBeVisible();
    await expect(page.getByRole("option", { name: /Maya Savings.*Savings/i })).toBeVisible();
    await page.getByRole("option", { name: /GCash/i }).click();
    await expect(sourceTrigger).toContainText("GCash");

    await page.getByRole("button", { name: /More details/i }).click();
    const storeInput = page.getByPlaceholder("Search or add store...");
    await storeInput.fill("GRAB MOVEIT");
    await storeInput.blur();
    await expect(storeInput).toHaveValue("Move It");

    await storeInput.fill("meralco");
    await expect(page.getByText(/Matches existing "Meralco"/i)).toBeVisible();
    await storeInput.blur();
    await expect(storeInput).toHaveValue("Meralco");

    await storeInput.fill("DALI");
    await storeInput.blur();
    await expect(storeInput).toHaveValue("DALI");
  });
});
