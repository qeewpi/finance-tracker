const SPREADSHEET_ID = "1zGsdHthSIj3ssypEpSt0McRdNKK0bRrIoQwW70Uk6jA";
const SHEET_EXPENSES = "Monthly Expenses";
const SHEET_CATALOG = "Catalog Lookup";
const SHEET_SOURCES = "Sources";
const HEADER_ROW = 8;
const FIRST_DATA_ROW = 9;
const SOURCES_FIRST_ROW = 5;
const CACHE_TTL_HTML = 300;
const HTML_CACHE_VERSION = 6;
const CACHE_TTL_BOOTSTRAP = 300;
const CACHE_TTL_HOME = 60;
const CACHE_KEY_HOME = "home_data_v2";
const CACHE_KEY_BOOTSTRAP = "bootstrap_data_v1";
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

let cachedWorkbook_ = null;
let cachedTz_ = null;

function getWorkbook_() {
  if (!cachedWorkbook_) {
    cachedWorkbook_ =
      SpreadsheetApp.getActiveSpreadsheet() ||
      SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  return cachedWorkbook_;
}

function getTimeZone_() {
  if (!cachedTz_) {
    cachedTz_ = Session.getScriptTimeZone() || "Asia/Manila";
  }
  return cachedTz_;
}

function invalidateDataCaches_() {
  try {
    CacheService.getScriptCache().removeAll([
      CACHE_KEY_HOME,
      CACHE_KEY_BOOTSTRAP,
    ]);
  } catch (_) {}
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getEvaluatedHtml_(file) {
  const cache = CacheService.getScriptCache();
  const cacheKey = "page_html_v" + HTML_CACHE_VERSION + "_" + file;
  const cachedHtml = cache.get(cacheKey);
  if (cachedHtml) return cachedHtml;

  const html = HtmlService.createTemplateFromFile(file).evaluate().getContent();
  try {
    cache.put(cacheKey, html, CACHE_TTL_HTML);
  } catch (_) {}
  return html;
}

function renderPage(templateName, title) {
  return HtmlService.createHtmlOutput(getEvaluatedHtml_(templateName))
    .setTitle(title)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      "viewport",
      "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no",
    );
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("💸 Expense App")
    .addItem("🏠 Open Home Dashboard", "openHomeSidebar")
    .addItem("➕ Open Expense Entry Sidebar", "openExpenseSidebar")
    .addItem("🪟 Open Expense Entry Modal", "openExpenseModal")
    .addSeparator()
    .addItem("📅 Sort Table by Date (A → Z)", "sortExpensesByDate")
    .addToUi();
}

function openHomeSidebar() {
  SpreadsheetApp.getUi().showSidebar(
    renderPage("Home", "Expenses").setWidth(400),
  );
}

function openExpenseSidebar() {
  SpreadsheetApp.getUi().showSidebar(
    renderPage("ExpenseForm", "New Entry").setWidth(400),
  );
}

function openExpenseModal() {
  SpreadsheetApp.getUi().showModalDialog(
    renderPage("ExpenseForm", "New Entry").setWidth(460).setHeight(680),
    "New Entry",
  );
}

function doGet(e) {
  const page = (e && e.parameter && e.parameter.page) || "home";
  const routes = {
    home: { file: "Home", title: "Expenses" },
    form: { file: "ExpenseForm", title: "New Entry" },
  };
  const route = routes[page] || routes.home;
  return renderPage(route.file, route.title);
}

function getPageHtml(pageName) {
  const allowed = { home: "Home", form: "ExpenseForm" };
  return getEvaluatedHtml_(allowed[pageName] || "Home");
}

function createBatchDateFormatter_(tz) {
  const offset = Utilities.formatDate(new Date(), tz, "Z");
  const sign = offset.charAt(0) === "-" ? -1 : 1;
  const hours = Number(offset.slice(1, 3)) || 0;
  const minutes = Number(offset.slice(3, 5)) || 0;
  const offsetMs = sign * (hours * 60 + minutes) * 60000;

  return {
    formatMonthYear(date) {
      const shifted = new Date(date.getTime() + offsetMs);
      return MONTH_NAMES[shifted.getUTCMonth()] + " " + shifted.getUTCFullYear();
    },
    formatRowDate(date) {
      const shifted = new Date(date.getTime() + offsetMs);
      const year = shifted.getUTCFullYear();
      const month = shifted.getUTCMonth();
      const day = shifted.getUTCDate();
      return {
        iso: year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0"),
        label: MONTH_SHORT[month] + " " + day,
      };
    },
  };
}

function readExpenseSheet_() {
  const sheet = getWorkbook_().getSheetByName(SHEET_EXPENSES);
  if (!sheet) throw new Error("Could not find sheet: " + SHEET_EXPENSES);
  return sheet;
}

function parseTransactionsFromRows_(rows, startRow, fmt) {
  const transactions = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx];
    const rawDate = row[0];
    const description = String(row[1] || "").trim();
    const amount = Math.abs(Number(row[7]) || 0);
    if (!rawDate && !description && amount === 0) continue;

    let sortDate = "";
    let dateLabel = "";
    if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
      const formatted = fmt.formatRowDate(rawDate);
      sortDate = formatted.iso;
      dateLabel = formatted.label;
    } else if (rawDate !== "" && rawDate != null) {
      sortDate = String(rawDate).trim();
      dateLabel = sortDate;
    }

    const account = String(row[2] || "").trim() || "General";
    const storePlatform = String(row[4] || "").trim();

    transactions.push({
      row: startRow + idx,
      dateIso: sortDate,
      dateLabel: dateLabel,
      description: description || "(Untitled)",
      account: account,
      source: account,
      category: String(row[3] || "").trim(),
      storePlatform: storePlatform,
      seller: storePlatform,
      type: String(row[5] || "").trim() || "Expense",
      status: String(row[6] || "").trim() || "Paid",
      amount: amount,
      cashBalance: Number(row[8]) || 0,
      notes: String(row[10] || "").trim(),
    });
  }

  transactions.sort((a, b) => {
    if (a.dateIso === b.dateIso) return b.row - a.row;
    return a.dateIso < b.dateIso ? 1 : -1;
  });
  return transactions;
}

function getHomeDashboardData(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    const cached = cache.get(CACHE_KEY_HOME);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (_) {}
    }
  }

  const sheet = readExpenseSheet_();
  const fmt = createBatchDateFormatter_(getTimeZone_());
  const lastRow = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  const allValues = sheet.getRange(5, 1, lastRow - 4, 11).getValues();
  const summaryVals = allValues[0] || [];
  const toggleRow = allValues[1] || [];
  const dataRows = allValues.slice(FIRST_DATA_ROW - 5);

  const transactions = parseTransactionsFromRows_(dataRows, FIRST_DATA_ROW, fmt);
  const sources = computeSourcesWithBalances_(readSources_(), transactions);

  const now = new Date();
  const result = {
    monthLabel: fmt.formatMonthYear(now),
    todayIso: fmt.formatRowDate(now).iso,
    kpis: {
      availableCash: Number(summaryVals[0]) || 0,
      savings: Number(summaryVals[2]) || 0,
      expected: Number(summaryVals[7]) || 0,
      unpaid: Math.abs(Number(summaryVals[9]) || 0),
      projectedMonthEnd: Number(summaryVals[10]) || 0,
      includeSavings: Boolean(toggleRow[10]),
    },
    balances: [],
    sources: sources,
    transactions: transactions,
  };

  try {
    cache.put(CACHE_KEY_HOME, JSON.stringify(result), CACHE_TTL_HOME);
  } catch (_) {}

  return result;
}

function getAllTransactions() {
  return getHomeDashboardData(false).transactions;
}

function getRecentTransactions(limit) {
  const count = Math.max(1, Math.min(20, Number(limit) || 5));
  return getHomeDashboardData(false).transactions.slice(0, count);
}

function setIncludeSavings(includeSavings) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = readExpenseSheet_();

    const flag = Boolean(includeSavings);
    sheet.getRange("K6").setValue(flag);
    SpreadsheetApp.flush();
    const projectedMonthEnd = Number(sheet.getRange("K5").getValue()) || 0;
    invalidateDataCaches_();

    return {
      includeSavings: flag,
      projectedMonthEnd: projectedMonthEnd,
    };
  } finally {
    lock.releaseLock();
  }
}

function markTransactionPaid(rowNumber) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = readExpenseSheet_();
    const row = Number(rowNumber);
    if (row < FIRST_DATA_ROW) throw new Error("Invalid row");

    sheet.getRange(row, 7).setValue("Paid");
    invalidateDataCaches_();
    return { success: true, row: row };
  } finally {
    lock.releaseLock();
  }
}

function getAppBootstrapData(forceRefresh) {
  const tz = getTimeZone_();
  const todayStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const cache = CacheService.getScriptCache();

  if (!forceRefresh) {
    const cached = cache.get(CACHE_KEY_BOOTSTRAP);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        parsed.today = todayStr;
        return parsed;
      } catch (_) {}
    }
  }

  const ss = getWorkbook_();
  const expenseSheet = readExpenseSheet_();
  const catalogSheet = ss.getSheetByName(SHEET_CATALOG);

  const catalogItems = [];
  const categorySet = new Set([
    "Household Items",
    "Laundry",
    "Food & Drinks",
    "Bills & Utilities",
    "Loan / BNPL",
    "Pets & Cats",
    "Transport",
    "Personal Care",
    "Salary / Income",
    "Savings Transfer",
  ]);
  const storePlatformSet = new Set([
    "Pinduoduo",
    "Shopee",
    "Lazada",
    "Local Grocery / Supermarket",
    "TikTok Shop",
  ]);

  if (catalogSheet) {
    const lastCatRow = catalogSheet.getLastRow();
    if (lastCatRow >= 2) {
      const catValues = catalogSheet.getRange(2, 1, lastCatRow - 1, 7).getValues();
      for (let i = 0; i < catValues.length; i++) {
        const row = catValues[i];
        const name = String(row[0] || "").trim();
        if (!name) continue;
        const cat = String(row[1] || "").trim();
        const platform = String(row[4] || "").trim();
        if (cat) categorySet.add(cat);
        if (platform) storePlatformSet.add(platform.split(" - ")[0].trim());

        catalogItems.push({
          name: name,
          category: cat,
          unitPrice: Number(row[2]) || 0,
          tabSource: String(row[3] || "").trim(),
          storePlatform: platform,
          chineseLabel: String(row[5] || "").trim(),
          packSize: String(row[6] || "").trim(),
        });
      }
    }
  }

  const lastRow = Math.max(expenseSheet.getLastRow(), 50);
  const existingRows = expenseSheet
    .getRange(FIRST_DATA_ROW, 1, lastRow - FIRST_DATA_ROW + 1, 11)
    .getValues();

  const accountSet = new Set([
    "Maya",
    "Maya Savings",
    "MariBank",
    "Cash on Hand",
    "GCash",
    "Payroll",
    "Shopee / BNPL",
    "Shopee / Loan",
  ]);

  for (let i = 0; i < existingRows.length; i++) {
    const r = existingRows[i];
    const acct = String(r[2] || "").trim();
    const cat = String(r[3] || "").trim();
    const store = String(r[4] || "").trim();
    if (acct) accountSet.add(acct);
    if (cat) categorySet.add(cat);
    if (store) storePlatformSet.add(store);
  }

  const fmt = createBatchDateFormatter_(tz);
  const recentExpenses = [];
  const seenRecentKeys = new Set();

  for (let i = existingRows.length - 1; i >= 0; i--) {
    const r = existingRows[i];
    const desc = String(r[1] || "").trim();
    if (!desc) continue;

    const entryType = String(r[5] || "").trim() || "Expense";
    if (entryType !== "Expense") continue;

    const acct = String(r[2] || "").trim();
    const cat = String(r[3] || "").trim();
    const store = String(r[4] || "").trim();
    const status = String(r[6] || "").trim() || "Paid";
    const amount = Math.abs(Number(r[7]) || 0);
    const notes = String(r[10] || "").trim();

    const dedupKey = [
      desc.toLowerCase(),
      cat.toLowerCase(),
      store.toLowerCase(),
    ].join("|");
    if (seenRecentKeys.has(dedupKey)) continue;
    seenRecentKeys.add(dedupKey);

    let dateLabel = "";
    const rawDate = r[0];
    if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
      dateLabel = fmt.formatRowDate(rawDate).label;
    } else if (rawDate !== "" && rawDate != null) {
      dateLabel = String(rawDate).trim();
    }

    recentExpenses.push({
      name: desc,
      account: acct,
      category: cat,
      storePlatform: store,
      type: entryType,
      status: status,
      amount: amount,
      notes: notes,
      dateLabel: dateLabel,
    });

    if (recentExpenses.length >= 80) break;
  }

  let types = ["Expense", "Income", "Savings", "Starting Cash"];
  let statuses = ["Paid", "Unpaid", "Expected", "On Hand"];

  const validations = expenseSheet.getRange("F9:G9").getDataValidations()[0];
  const typeRule = validations[0];
  if (
    typeRule &&
    typeRule.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST
  ) {
    const vals = typeRule.getCriteriaValues()[0];
    if (Array.isArray(vals) && vals.length) types = vals;
  }

  const statusRule = validations[1];
  if (
    statusRule &&
    statusRule.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST
  ) {
    const vals = statusRule.getCriteriaValues()[0];
    if (Array.isArray(vals) && vals.length) statuses = vals;
  }

  const result = {
    today: todayStr,
    catalog: catalogItems,
    recentExpenses: recentExpenses,
    accounts: Array.from(accountSet),
    sources: Array.from(accountSet),
    categories: Array.from(categorySet),
    storePlatforms: Array.from(storePlatformSet),
    sellers: Array.from(storePlatformSet),
    types: types,
    statuses: statuses,
  };

  try {
    cache.put(CACHE_KEY_BOOTSTRAP, JSON.stringify(result), CACHE_TTL_BOOTSTRAP);
  } catch (_) {}

  return result;
}

function findLastPopulatedRow_(sheet) {
  const maxCheckRow = Math.max(sheet.getLastRow(), 50);
  const colABValues = sheet
    .getRange(FIRST_DATA_ROW, 1, maxCheckRow - FIRST_DATA_ROW + 1, 2)
    .getValues();

  let lastPopulatedRow = HEADER_ROW;
  for (let i = 0; i < colABValues.length; i++) {
    if (
      String(colABValues[i][0] || "").trim() !== "" ||
      String(colABValues[i][1] || "").trim() !== ""
    ) {
      lastPopulatedRow = FIRST_DATA_ROW + i;
    }
  }
  return lastPopulatedRow;
}

function buildEntryRowValues_(targetRow, payload) {
  const parts = String(payload.date || "").split("-");
  const entryDate =
    parts.length === 3
      ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
      : new Date();

  const description = String(payload.description || "").trim();
  const account = String(payload.account ?? payload.source ?? "").trim();
  const category = String(payload.category || "").trim();
  const storePlatform = String(payload.storePlatform ?? payload.seller ?? "").trim();
  const entryType = String(payload.type || "Expense").trim();
  const entryStatus = String(payload.status || "Paid").trim();
  const notes = String(payload.notes || "").trim();
  const rawAmount = Math.abs(Number(payload.amount) || 0);
  const qty = Math.max(1, Number(payload.quantity) || 1);
  const isCatalogExact = Boolean(payload.isCatalogExact);

  let amountCellVal;
  if (entryType === "Expense" && isCatalogExact && qty === 1 && !payload.priceOverridden) {
    amountCellVal = `=VLOOKUP(B${targetRow}, 'Catalog Lookup'!$A$2:$C$100, 3, FALSE)`;
  } else {
    amountCellVal = rawAmount;
  }

  const runningCashFormula = `=IF(A${targetRow}="", "", SUMIFS($H$9:H${targetRow}, $F$9:F${targetRow}, "<>Savings", $F$9:F${targetRow}, "<>Expense") - SUMIFS($H$9:H${targetRow}, $F$9:F${targetRow}, "Expense"))`;
  const runningTotalFormula = `=IF(A${targetRow}="", "", SUMIFS($H$9:H${targetRow}, $F$9:F${targetRow}, "<>Expense") - SUMIFS($H$9:H${targetRow}, $F$9:F${targetRow}, "Expense"))`;

  return {
    description: description,
    amount: rawAmount,
    rowValues: [
      entryDate,
      description,
      account,
      category,
      storePlatform,
      entryType,
      entryStatus,
      amountCellVal,
      runningCashFormula,
      runningTotalFormula,
      notes,
    ],
  };
}

function syncSummaryFormulas_(sheet, lastRow) {
  if (lastRow <= 117) return;
  sheet.getRange("A5").setFormula(
    `=SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "<>Savings", F9:F${lastRow}, "<>Expense", G9:G${lastRow}, "On Hand") + SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "<>Savings", F9:F${lastRow}, "<>Expense", G9:G${lastRow}, "Paid") - SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Expense", G9:G${lastRow}, "Paid")`,
  );
  sheet.getRange("C5").setFormula(
    `=SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Savings", G9:G${lastRow}, "On Hand") + SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Savings", G9:G${lastRow}, "Paid")`,
  );
  sheet.getRange("H5").setFormula(
    `=SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Income", G9:G${lastRow}, "Expected")`,
  );
  sheet.getRange("J5").setFormula(
    `=SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Expense", G9:G${lastRow}, "Unpaid")`,
  );
}

function addExpenseEntry(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const sheet = readExpenseSheet_();
    const lastPopulatedRow = findLastPopulatedRow_(sheet);
    const targetRow = lastPopulatedRow + 1;
    const templateRow = Math.max(lastPopulatedRow, FIRST_DATA_ROW);

    if (targetRow > sheet.getMaxRows()) {
      sheet.insertRowAfter(lastPopulatedRow);
    }

    const sourceRange = sheet.getRange(templateRow, 1, 1, 11);
    const targetRange = sheet.getRange(targetRow, 1, 1, 11);
    sourceRange.copyTo(targetRange, SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);

    const built = buildEntryRowValues_(targetRow, payload);
    targetRange.setValues([built.rowValues]);
    syncSummaryFormulas_(sheet, targetRow);

    if (payload.autoSort) {
      sortExpensesByDate(sheet);
    } else {
      invalidateDataCaches_();
    }

    return {
      success: true,
      row: targetRow,
      description: built.description,
      amount: built.amount,
    };
  } finally {
    lock.releaseLock();
  }
}

function updateExpenseEntry(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const row = Number(payload && payload.row);
    if (!Number.isInteger(row) || row < FIRST_DATA_ROW) {
      throw new Error("Invalid transaction row");
    }

    const sheet = readExpenseSheet_();
    const built = buildEntryRowValues_(row, payload);
    sheet.getRange(row, 1, 1, 11).setValues([built.rowValues]);
    SpreadsheetApp.flush();

    if (payload.autoSort) {
      sortExpensesByDate(sheet);
    } else {
      invalidateDataCaches_();
    }

    return {
      success: true,
      row: row,
      description: built.description,
      amount: built.amount,
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteExpenseEntry(rowNumber) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const row = Number(rowNumber);
    if (!Number.isInteger(row) || row < FIRST_DATA_ROW) {
      throw new Error("Invalid transaction row");
    }

    const sheet = readExpenseSheet_();
    const lastPopulatedRow = findLastPopulatedRow_(sheet);

    if (row === FIRST_DATA_ROW && lastPopulatedRow <= FIRST_DATA_ROW) {
      sheet.getRange(row, 1, 1, 8).clearContent();
      sheet.getRange(row, 11).clearContent();
    } else {
      sheet.deleteRow(row);
      const newLast = findLastPopulatedRow_(sheet);
      if (newLast >= row) {
        const count = newLast - row + 1;
        const formulas = [];
        for (let r = row; r <= newLast; r++) {
          formulas.push([
            `=IF(A${r}="", "", SUMIFS($H$9:H${r}, $F$9:F${r}, "<>Savings", $F$9:F${r}, "<>Expense") - SUMIFS($H$9:H${r}, $F$9:F${r}, "Expense"))`,
            `=IF(A${r}="", "", SUMIFS($H$9:H${r}, $F$9:F${r}, "<>Expense") - SUMIFS($H$9:H${r}, $F$9:F${r}, "Expense"))`,
          ]);
        }
        sheet.getRange(row, 9, count, 2).setFormulas(formulas);
      }
      syncSummaryFormulas_(sheet, newLast);
    }

    SpreadsheetApp.flush();
    invalidateDataCaches_();
    return { success: true, row: row };
  } finally {
    lock.releaseLock();
  }
}

function sortExpensesByDate(existingSheet) {
  const sheet = existingSheet || readExpenseSheet_();
  const filter = sheet.getFilter();
  if (filter) {
    filter.sort(1, true);
  } else {
    const lastRow = Math.max(sheet.getLastRow(), 50);
    sheet
      .getRange(FIRST_DATA_ROW, 1, lastRow - FIRST_DATA_ROW + 1, 11)
      .sort({ column: 1, ascending: true });
  }
  invalidateDataCaches_();
}

function readSources_() {
  const sheet = getWorkbook_().getSheetByName(SHEET_SOURCES);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  if (lastRow < SOURCES_FIRST_ROW) return [];

  const rows = sheet
    .getRange(SOURCES_FIRST_ROW, 1, lastRow - SOURCES_FIRST_ROW + 1, 5)
    .getValues();
  const sources = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const id = String(row[0] || "").trim();
    const name = String(row[1] || "").trim();
    if (!id && !name) continue;

    const rawBal = row[2];
    const baseBalance =
      typeof rawBal === "number"
        ? rawBal
        : Number(String(rawBal || "0").replace(/[^0-9.-]/g, "")) || 0;
    const rawType = String(row[3] || "").trim();
    const type = rawType === "Savings" ? "Savings" : "Spendable";

    sources.push({
      rowNumber: SOURCES_FIRST_ROW + i,
      id: id || "src_" + name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      name: name || id,
      baseBalance: baseBalance,
      type: type,
      updatedAt: row[4] ? String(row[4]) : "",
    });
  }
  return sources;
}

function computeSourcesWithBalances_(sources, transactions) {
  const expenseSums = {};
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    if (tx.type !== "Expense") continue;
    const key = String(tx.source || tx.account || "").trim().toLowerCase();
    if (!key) continue;
    expenseSums[key] = (expenseSums[key] || 0) + Math.abs(Number(tx.amount) || 0);
  }

  return sources.map((src) => {
    const key = src.name.toLowerCase();
    const spent = expenseSums[key] || 0;
    return {
      id: src.id,
      name: src.name,
      baseBalance: src.baseBalance,
      spent: spent,
      currentBalance: src.baseBalance - spent,
      type: src.type,
      updatedAt: src.updatedAt,
    };
  });
}

function getSources() {
  return getHomeDashboardData(false).sources || [];
}

function upsertSource(payload) {
  const sheet = getWorkbook_().getSheetByName(SHEET_SOURCES);
  if (!sheet) {
    throw new Error('Sheet "' + SHEET_SOURCES + '" not found.');
  }

  const name = String((payload && payload.name) || "").trim();
  if (!name) {
    throw new Error("Source name is required.");
  }

  const type = payload.type === "Savings" ? "Savings" : "Spendable";
  const desiredCurrent = Number(payload.currentBalance);
  const transactions = getHomeDashboardData(true).transactions || [];
  const existingSources = readSources_();
  const targetId = String((payload && payload.id) || "").trim();

  let match = existingSources.find(
    (s) => (targetId && s.id === targetId) || s.name.toLowerCase() === name.toLowerCase()
  );

  let spent = 0;
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    if (tx.type !== "Expense") continue;
    const key = String(tx.source || tx.account || "").trim().toLowerCase();
    if (key === name.toLowerCase()) {
      spent += Math.abs(Number(tx.amount) || 0);
    }
  }

  const newBaseBalance = isNaN(desiredCurrent)
    ? match ? match.baseBalance : 0
    : desiredCurrent + spent;
  const nowStr = Utilities.formatDate(new Date(), getTimeZone_(), "yyyy-MM-dd HH:mm:ss");
  const id = (match && match.id) || targetId || "src_" + name.toLowerCase().replace(/[^a-z0-9]+/g, "_");

  if (match) {
    sheet.getRange(match.rowNumber, 1, 1, 5).setValues([[id, name, newBaseBalance, type, nowStr]]);
  } else {
    const nextRow = Math.max(sheet.getLastRow() + 1, SOURCES_FIRST_ROW);
    sheet.getRange(nextRow, 1, 1, 5).setValues([[id, name, newBaseBalance, type, nowStr]]);
  }

  invalidateDataCaches_();
  return getHomeDashboardData(true).sources;
}

function deleteSource(idOrName) {
  const sheet = getWorkbook_().getSheetByName(SHEET_SOURCES);
  if (!sheet) {
    throw new Error('Sheet "' + SHEET_SOURCES + '" not found.');
  }

  const key = String(idOrName || "").trim().toLowerCase();
  if (!key) {
    throw new Error("Source identifier is required.");
  }

  const existingSources = readSources_();
  const match = existingSources.find(
    (s) => s.id.toLowerCase() === key || s.name.toLowerCase() === key
  );
  if (!match) {
    throw new Error("Source not found.");
  }

  sheet.deleteRow(match.rowNumber);
  invalidateDataCaches_();
  return getHomeDashboardData(true).sources;
}
