import { expect, test, type Page } from "@playwright/test";
import {
  mountApp,
  openAllSources,
  openBudgets,
  openExpenseForm,
  openMetrics,
  openSourceDetail,
} from "./fixtures";

async function assertCommonGeometry(page: Page, viewName: string) {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const scrollW = document.documentElement.scrollWidth;

    // 1. Check zero computed box-shadows across visible DOM
    const shadowViolations: string[] = [];
    for (const el of document.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (style.boxShadow && style.boxShadow !== "none") {
        shadowViolations.push(`${el.tagName}.${el.className}: ${style.boxShadow}`);
      }
    }

    // 2. Check card titles align flush-left (within 1px)
    const cardTitleXs = [...document.querySelectorAll('[data-slot="card-title"]')]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => Math.round(r.left));

    // 3. Check canonical 40px control heights (Button, Input, SelectTrigger)
    const controlHeightViolations: string[] = [];
    for (const sel of [
      '[data-slot="button"]',
      '[data-slot="input"]',
      '[data-slot="select-trigger"]',
    ]) {
      for (const el of document.querySelectorAll(sel)) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (Math.abs(rect.height - 40) > 1.5) {
          controlHeightViolations.push(
            `${sel} (${el.textContent?.trim().slice(0, 20)}): ${rect.height.toFixed(1)}px`,
          );
        }
      }
    }

    // 4. Check 4px-grid symmetric padding on standard cards (excluding p-0 collapsible wrappers)
    const cardPaddingViolations: string[] = [];
    for (const el of document.querySelectorAll('[data-slot="card"]')) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const st = getComputedStyle(el);
      const pl = Math.round(parseFloat(st.paddingLeft));
      const pr = Math.round(parseFloat(st.paddingRight));
      const pt = Math.round(parseFloat(st.paddingTop));
      const pb = Math.round(parseFloat(st.paddingBottom));
      if (pl !== pr) {
        cardPaddingViolations.push(`asymmetric card padding L=${pl}px R=${pr}px`);
      }
      for (const [side, px] of [
        ["L", pl],
        ["R", pr],
        ["T", pt],
        ["B", pb],
      ] as const) {
        if (px % 4 !== 0) {
          cardPaddingViolations.push(`off-4px card padding ${side}=${px}px`);
        }
      }
    }

    // 5. Check card header right-edge symmetry (CardHeaderLink vs static header counts, Q-04)
    const headerRightEdges: number[] = [];
    for (const header of document.querySelectorAll('[data-slot="card-header"]')) {
      const rect = header.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const link = header.querySelector('[data-slot="card-header-link"]');
      if (link) {
        // CardHeaderLink uses -mr-2 px-2 invisible hit padding; measure its text/chevron content right edge
        const lastChild = link.lastElementChild ?? link;
        headerRightEdges.push(Math.round(lastChild.getBoundingClientRect().right));
      } else if (header.children.length >= 2) {
        const last = header.lastElementChild;
        if (last && !last.querySelector('[data-slot="button"]')) {
          headerRightEdges.push(Math.round(last.getBoundingClientRect().right));
        }
      }
    }

    // 6. Check row-wise alignment in TransactionRow and BreakdownStatItem (Q-05)
    const rowAlignmentViolations: string[] = [];
    for (const row of document.querySelectorAll(
      '[data-slot="transaction-row"], [data-slot="breakdown-stat-item"]',
    )) {
      const pair = row.querySelector(".items-baseline.justify-between");
      if (!pair || pair.children.length < 2) continue;
      const leftRect = pair.children[0].getBoundingClientRect();
      const rightRect = pair.children[1].getBoundingClientRect();
      if (leftRect.width === 0 || rightRect.width === 0) continue;
      if (Math.abs(leftRect.top - rightRect.top) > 4) {
        rowAlignmentViolations.push(
          `${row.getAttribute("data-slot")}: left.top=${leftRect.top.toFixed(1)} vs right.top=${rightRect.top.toFixed(1)}`,
        );
      }
    }

    return {
      vw,
      scrollW,
      shadowViolations,
      cardTitleXs,
      controlHeightViolations,
      cardPaddingViolations,
      headerRightEdges,
      rowAlignmentViolations,
    };
  });

  expect(report.scrollW, `${viewName}: horizontal overflow detected`).toBeLessThanOrEqual(
    report.vw + 1,
  );
  expect(report.shadowViolations, `${viewName}: computed drop shadows found`).toEqual([]);
  expect(
    report.controlHeightViolations,
    `${viewName}: non-canonical control heights`,
  ).toEqual([]);
  expect(
    report.cardPaddingViolations,
    `${viewName}: off-4px or asymmetric card padding`,
  ).toEqual([]);
  expect(
    report.rowAlignmentViolations,
    `${viewName}: baseline row alignment drift (Q-05)`,
  ).toEqual([]);

  if (report.cardTitleXs.length > 1) {
    const spread = Math.max(...report.cardTitleXs) - Math.min(...report.cardTitleXs);
    expect(spread, `${viewName}: card titles not flush-left aligned`).toBeLessThanOrEqual(2);
  }

  if (report.headerRightEdges.length > 1) {
    const spread =
      Math.max(...report.headerRightEdges) - Math.min(...report.headerRightEdges);
    expect(
      spread,
      `${viewName}: CardHeaderLink and static counts not flush-right aligned (Q-04)`,
    ).toBeLessThanOrEqual(2);
  }
}

for (const darkMode of [false, true]) {
  const modeLabel = darkMode ? "dark" : "light";

  test.describe(`Layout geometry & symmetry (${modeLabel})`, () => {
    test(`Home, Sources, Metrics, Expense Form, Source Detail (${modeLabel})`, async ({
      page,
    }) => {
      await mountApp(page, { darkMode });
      await assertCommonGeometry(page, `Home (${modeLabel})`);

      await openMetrics(page);
      await assertCommonGeometry(page, `Metrics (${modeLabel})`);

      await page.getByRole("button", { name: "Back" }).click();
      await page.getByText("Total Balance").waitFor({ state: "visible" });

      await openBudgets(page);
      await page.locator('[data-slot="budget-category-row"]').first().click();
      await assertCommonGeometry(page, `Budgets (${modeLabel})`);

      await page.getByRole("button", { name: /Edit budgets/i }).click();
      await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });
      await assertCommonGeometry(page, `Budget Limits Step 1 (${modeLabel})`);

      await page.getByRole("button", { name: /Edit monthly limit/i }).click();
      await page.getByLabel("Monthly limit").waitFor({ state: "visible" });
      await assertCommonGeometry(page, `Budget Limits Step 2 (${modeLabel})`);

      await page.getByRole("button", { name: "Back" }).click();
      await page.getByRole("heading", { name: "Budget Limits" }).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Back" }).click();
      await page.getByText("Monthly Limit").waitFor({ state: "visible" });

      await page.getByRole("button", { name: "Back" }).click();
      await page.getByText("Total Balance").waitFor({ state: "visible" });

      await openAllSources(page);
      await assertCommonGeometry(page, `Sources (${modeLabel})`);

      await openSourceDetail(page);
      await assertCommonGeometry(page, `Source Detail (${modeLabel})`);

      await page.getByRole("button", { name: "Back" }).click();
      await page.getByRole("heading", { name: "Sources" }).waitFor({ state: "visible" });
      await page.getByRole("button", { name: "Back" }).click();
      await page.getByText("Total Balance").waitFor({ state: "visible" });

      await openExpenseForm(page);
      await assertCommonGeometry(page, `Expense Form (${modeLabel})`);
    });
  });
}
