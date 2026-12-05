const SPREADSHEET_ID = "1zGsdHthSIj3ssypEpSt0McRdNKK0bRrIoQwW70Uk6jA";
const SHEET_EXPENSES = "Monthly Expenses";
const SHEET_CATALOG = "Catalog Lookup";
const HEADER_ROW = 8;
const FIRST_DATA_ROW = 9;
const CACHE_TTL_HTML = 300;
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

let cachedWorkbook_ = null;

function getWorkbook_() {
  if (!cachedWorkbook_) {
    cachedWorkbook_ =
      SpreadsheetApp.getActiveSpreadsheet() ||
      SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  return cachedWorkbook_;
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function renderPage(templateName, title) {
  const tpl = HtmlService.createTemplateFromFile(templateName);
  tpl.appUrl = ScriptApp.getService().getUrl();
  return tpl
    .evaluate()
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
  const file = allowed[pageName] || "Home";
  const cache = CacheService.getScriptCache();
  const cacheKey = "page_html_v1_" + file;
  const cachedHtml = cache.get(cacheKey);
  if (cachedHtml) return cachedHtml;

  const tpl = HtmlService.createTemplateFromFile(file);
  tpl.appUrl = "";
  const html = tpl.evaluate().getContent();
  try {
    cache.put(cacheKey, html, CACHE_TTL_HTML);
  } catch (_) {}
  return html;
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

function buildTransactionsList_(sheet, fmt) {
  const lastRow = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  const rows = sheet.getRange(FIRST_DATA_ROW, 1, lastRow - FIRST_DATA_ROW + 1, 11).getValues();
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
      _sortDate: sortDate,
      row: FIRST_DATA_ROW + idx,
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
    if (a._sortDate === b._sortDate) return b.row - a.row;
    return a._sortDate < b._sortDate ? 1 : -1;
  });
  for (let i = 0; i < transactions.length; i++) delete transactions[i]._sortDate;
  return transactions;
}

function getHomeDashboardData() {
  const sheet = readExpenseSheet_();
  const tz = Session.getScriptTimeZone() || "Asia/Manila";
  const fmt = createBatchDateFormatter_(tz);
  const summaryBlock = sheet.getRange("A5:K6").getValues();
  const summaryVals = summaryBlock[0];
  const toggleRow = summaryBlock[1];

  const kpis = {
    availableCash: Number(summaryVals[0]) || 0,
    savings: Number(summaryVals[2]) || 0,
    expected: Number(summaryVals[7]) || 0,
    unpaid: Math.abs(Number(summaryVals[9]) || 0),
    projectedMonthEnd: Number(summaryVals[10]) || 0,
    includeSavings: Boolean(toggleRow[10]),
  };

  return {
    monthLabel: fmt.formatMonthYear(new Date()),
    kpis: kpis,
    balances: [],
    transactions: [],
  };
}

function getAllTransactions() {
  const tz = Session.getScriptTimeZone() || "Asia/Manila";
  return buildTransactionsList_(readExpenseSheet_(), createBatchDateFormatter_(tz));
}

function getRecentTransactions(limit) {
  const count = Math.max(1, Math.min(20, Number(limit) || 5));
  const sheet = readExpenseSheet_();
  const tz = Session.getScriptTimeZone() || "Asia/Manila";
  const fmt = createBatchDateFormatter_(tz);
  const lastRow = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  const rows = sheet.getRange(FIRST_DATA_ROW, 1, lastRow - FIRST_DATA_ROW + 1, 11).getValues();
  const recent = [];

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

    const candidate = {
      sortDate,
      transaction: {
        row: FIRST_DATA_ROW + idx,
        dateLabel,
        description: description || "(Untitled)",
        account,
        source: account,
        category: String(row[3] || "").trim(),
        storePlatform,
        seller: storePlatform,
        type: String(row[5] || "").trim() || "Expense",
        status: String(row[6] || "").trim() || "Paid",
        amount,
        cashBalance: Number(row[8]) || 0,
        notes: String(row[10] || "").trim(),
      },
    };

    let insertAt = 0;
    while (insertAt < recent.length) {
      const current = recent[insertAt];
      if (
        current.sortDate < sortDate ||
        (current.sortDate === sortDate && current.transaction.row < candidate.transaction.row)
      ) {
        break;
      }
      insertAt++;
    }
    recent.splice(insertAt, 0, candidate);
    if (recent.length > count) recent.pop();
  }

  return recent.map((item) => item.transaction);
}

function setIncludeSavings(includeSavings) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = readExpenseSheet_();

    const flag = Boolean(includeSavings);
    sheet.getRange("K6").setValue(flag);
    SpreadsheetApp.flush();

    return {
      includeSavings: flag,
      projectedMonthEnd: Number(sheet.getRange("K5").getValue()) || 0,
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
    SpreadsheetApp.flush();
    return { success: true, row: row };
  } finally {
    lock.releaseLock();
  }
}

function getAppBootstrapData() {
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

  if (catalogSheet && catalogSheet.getLastRow() >= 2) {
    const lastCatRow = catalogSheet.getLastRow();
    const catValues = catalogSheet.getRange(2, 1, lastCatRow - 1, 7).getValues();
    catValues.forEach((row) => {
      const name = String(row[0] || "").trim();
      if (!name) return;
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
    });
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

  existingRows.forEach((r) => {
    const acct = String(r[2] || "").trim();
    const cat = String(r[3] || "").trim();
    const store = String(r[4] || "").trim();
    if (acct) accountSet.add(acct);
    if (cat) categorySet.add(cat);
    if (store) storePlatformSet.add(store);
  });

  const tz = Session.getScriptTimeZone() || "Asia/Manila";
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

  const typeRule = expenseSheet.getRange("F9").getDataValidation();
  if (
    typeRule &&
    typeRule.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST
  ) {
    const vals = typeRule.getCriteriaValues()[0];
    if (Array.isArray(vals) && vals.length) types = vals;
  }

  const statusRule = expenseSheet.getRange("G9").getDataValidation();
  if (
    statusRule &&
    statusRule.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST
  ) {
    const vals = statusRule.getCriteriaValues()[0];
    if (Array.isArray(vals) && vals.length) statuses = vals;
  }

  const todayStr = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || "Asia/Manila",
    "yyyy-MM-dd",
  );

  return {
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
}

function addExpenseEntry(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const sheet = readExpenseSheet_();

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

    const targetRow = lastPopulatedRow + 1;
    const templateRow = Math.max(lastPopulatedRow, FIRST_DATA_ROW);

    if (targetRow > sheet.getMaxRows()) {
      sheet.insertRowAfter(lastPopulatedRow);
    }

    const sourceRange = sheet.getRange(templateRow, 1, 1, 11);
    const targetRange = sheet.getRange(targetRow, 1, 1, 11);
    sourceRange.copyTo(targetRange, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sourceRange.copyTo(targetRange, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);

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

    targetRange.setValues([[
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
    ]]);

    if (targetRow > 117) {
      sheet.getRange("A5").setFormula(
        `=SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "<>Savings", F9:F${targetRow}, "<>Expense", G9:G${targetRow}, "On Hand") + SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "<>Savings", F9:F${targetRow}, "<>Expense", G9:G${targetRow}, "Paid") - SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "Expense", G9:G${targetRow}, "Paid")`,
      );
      sheet.getRange("C5").setFormula(
        `=SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "Savings", G9:G${targetRow}, "On Hand") + SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "Savings", G9:G${targetRow}, "Paid")`,
      );
      sheet.getRange("H5").setFormula(
        `=SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "Income", G9:G${targetRow}, "Expected")`,
      );
      sheet.getRange("J5").setFormula(
        `=SUMIFS(H9:H${targetRow}, F9:F${targetRow}, "Expense", G9:G${targetRow}, "Unpaid")`,
      );
    }

    if (payload.autoSort) {
      sortExpensesByDate();
    }

    return {
      success: true,
      row: targetRow,
      description: description,
      amount: rawAmount,
    };
  } finally {
    lock.releaseLock();
  }
}

function sortExpensesByDate() {
  const sheet = readExpenseSheet_();
  const filter = sheet.getFilter();
  if (filter) {
    filter.sort(1, true);
  } else {
    const lastRow = Math.max(sheet.getLastRow(), 50);
    sheet
      .getRange(FIRST_DATA_ROW, 1, lastRow - FIRST_DATA_ROW + 1, 11)
      .sort({ column: 1, ascending: true });
  }
}