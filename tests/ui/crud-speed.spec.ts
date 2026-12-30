import { expect, test } from "@playwright/test";
import {
  MOCK_BOOTSTRAP_DATA,
  MOCK_HOME_DATA,
  mountApp,
  openBudgets,
  openExpenseForm,
} from "./fixtures";

test.describe("CRUD Speed, Single-RPC & Optimistic UI", () => {
  test("startup performs a single getInitialAppData RPC", async ({ page }) => {
    await mountApp(page);
    await page.waitForTimeout(100);

    const callNames = await page.evaluate(() => {
      const calls =
        (window as unknown as { __gasCalls?: Array<{ fn: string }> })
          .__gasCalls ?? [];
      return calls.map((c) => c.fn);
    });

    expect(callNames.filter((n) => n === "getInitialAppData").length).toBe(1);
    expect(callNames.filter((n) => n === "getHomeDashboardData").length).toBe(0);
    expect(callNames.filter((n) => n === "getAppBootstrapData").length).toBe(0);
  });

  test("adding an entry updates Home optimistically before delayed RPC finishes with zero refetches", async ({
    page,
  }) => {
    await mountApp(page);

    await page.evaluate(() => {
      const w = window as unknown as {
        google: {
          script: {
            run: Record<string, unknown>;
          };
        };
        __gasCalls: Array<{ fn: string; args: unknown[] }>;
      };
      const calls = w.__gasCalls;
      calls.length = 0;

      const makeRunner = (
        onSuccess?: (res: unknown) => void,
        onFailure?: (err: Error) => void,
      ) => {
        const proxy: Record<string, unknown> = {
          withSuccessHandler: (cb: (res: unknown) => void) =>
            makeRunner(cb, onFailure),
          withFailureHandler: (cb: (err: Error) => void) =>
            makeRunner(onSuccess, cb),
          addExpenseEntry: (payload: Record<string, unknown>) => {
            calls.push({ fn: "addExpenseEntry", args: [payload] });
            setTimeout(() => {
              onSuccess?.({
                success: true,
                row: 120,
                transaction: {
                  row: 120,
                  dateIso: String(payload.date || "2026-12-26"),
                  dateLabel: "Dec 26",
                  timeIso: String(payload.time || ""),
                  timeLabel: "",
                  description: String(payload.description || ""),
                  account: String(payload.account || "GCash"),
                  source: String(payload.account || "GCash"),
                  category: String(payload.category || "Food & Drinks"),
                  storePlatform: "",
                  seller: "",
                  type: String(payload.type || "Expense"),
                  status: String(payload.status || "Completed"),
                  amount: Number(payload.amount) || 0,
                  cashBalance: 0,
                  notes: "",
                  activityAt: Date.now(),
                  deadlineIso: "",
                },
              });
            }, 450);
          },
          getInitialAppData: () => {
            calls.push({ fn: "getInitialAppData", args: [] });
            onFailure?.(new Error("Should not refetch on add"));
          },
          getHomeDashboardData: () => {
            calls.push({ fn: "getHomeDashboardData", args: [] });
          },
          getAppBootstrapData: () => {
            calls.push({ fn: "getAppBootstrapData", args: [] });
          },
        };
        return proxy;
      };
      w.google.script.run = makeRunner();
    });

    await openExpenseForm(page);
    await page.getByLabel("Amount").fill("250");
    await page.getByPlaceholder("e.g. Coffee, PLDT Bill, Salary").fill("Fast Espresso");
    await page.getByPlaceholder("Maya, MariBank...").fill("GCash");
    await page.getByRole("option", { name: "GCash" }).click();
    await page.getByRole("button", { name: "Add entry" }).click();

    // Immediately visible on Home before the 450ms server delay resolves
    await expect(
      page.locator('[data-slot="transaction-row"]').getByText("Fast Espresso", { exact: true }),
    ).toBeVisible({ timeout: 200 });

    // Wait for delayed server write to finish
    await page.waitForTimeout(600);
    await expect(page.getByText('"Fast Espresso" saved').first()).toBeVisible();

    const callNames = await page.evaluate(() => {
      const calls =
        (window as unknown as { __gasCalls?: Array<{ fn: string }> })
          .__gasCalls ?? [];
      return calls.map((c) => c.fn);
    });
    expect(callNames).toEqual(["addExpenseEntry"]);
  });

  test("saving Needs & Wants split + color sends a single saveBudgets RPC", async ({
    page,
  }) => {
    await mountApp(page);
    await openBudgets(page);

    await page.getByRole("button", { name: /Edit budgets/i }).click();
    await page.getByRole("button", { name: /Edit Needs and Wants split/i }).click();

    await page.evaluate(() => {
      const w = window as unknown as { __gasCalls: Array<{ fn: string }> };
      w.__gasCalls.length = 0;
    });

    await page.getByRole("button", { name: "70 · 30" }).click();
    await page.getByRole("button", { name: /Teal|Green|Orange|Amber/i }).first().click();
    await page.getByRole("button", { name: "Save" }).click();

    await page.waitForTimeout(150);
    const callNames = await page.evaluate(() => {
      const calls =
        (window as unknown as { __gasCalls?: Array<{ fn: string }> })
          .__gasCalls ?? [];
      return calls.map((c) => c.fn);
    });
    expect(callNames.filter((n) => n === "setCategoryStyle").length).toBe(0);
    expect(callNames.filter((n) => n === "saveBudgets").length).toBe(1);
  });

  test("failed delete rolls back optimistic UI state and shows error toast", async ({
    page,
  }) => {
    await mountApp(page);

    await page.evaluate(() => {
      const w = window as unknown as {
        google: { script: { run: Record<string, unknown> } };
      };
      const makeRunner = (
        onSuccess?: (res: unknown) => void,
        onFailure?: (err: Error) => void,
      ) => ({
        withSuccessHandler: (cb: (res: unknown) => void) =>
          makeRunner(cb, onFailure),
        withFailureHandler: (cb: (err: Error) => void) =>
          makeRunner(onSuccess, cb),
        deleteExpenseEntry: () => {
          setTimeout(() => onFailure?.(new Error("Sheet write failed")), 250);
        },
      });
      w.google.script.run = makeRunner();
    });

    await page.locator('[data-slot="transaction-row"]').first().click();
    await page.getByRole("button", { name: "More options" }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete" }).last().click();

    // Optimistically removed immediately
    await expect(page.getByText("Iced Americano & Croissant")).toHaveCount(0);

    // Rolled back after failure
    await expect(page.getByText("Sheet write failed").first()).toBeVisible();
    await expect(page.getByText("Iced Americano & Croissant")).toBeVisible();
  });

  test("server-injected warm cache renders immediately even when localStorage is empty (iOS)", async ({
    page,
  }) => {
    const payload = JSON.stringify({
      home: MOCK_HOME_DATA,
      bootstrap: MOCK_BOOTSTRAP_DATA,
    });

    await page.route("**/src/app.html", async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      const injected = body.replace(
        "</body>",
        `<script id="__ft_initial_data__" type="application/json">${payload}</script></body>`,
      );
      await route.fulfill({ response, body: injected });
    });

    await page.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
      const makeRunner = () => ({
        withSuccessHandler: () => makeRunner(),
        withFailureHandler: () => makeRunner(),
        // Hang forever to prove UI rendered from server-injected warm cache
        getInitialAppData: () => {},
      });
      (window as unknown as { google: unknown }).google = {
        script: { run: makeRunner() },
      };
    });

    await page.goto("/src/app.html");
    await expect(page.getByText("Total Balance")).toBeVisible();
    await expect(page.getByText("Iced Americano & Croissant")).toBeVisible();
    await expect(page.locator('[data-slot="skeleton"]')).toHaveCount(0);
  });
});
