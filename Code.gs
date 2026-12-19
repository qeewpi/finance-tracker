const SPREADSHEET_ID = "1zGsdHthSIj3ssypEpSt0McRdNKK0bRrIoQwW70Uk6jA";
const SHEET_EXPENSES = "Monthly Expenses";
const SHEET_CATALOG = "Catalog Lookup";
const SHEET_SOURCES = "Sources";
const SHEET_RECURRING = "Recurring";
const HEADER_ROW = 8;
const FIRST_DATA_ROW = 9;
const SOURCES_FIRST_ROW = 5;
const RECURRING_FIRST_ROW = 2;
const CACHE_TTL_HTML = 300;
const HTML_CACHE_VERSION = 88;
const CACHE_TTL_BOOTSTRAP = 300;
const CACHE_TTL_HOME = 60;
const CACHE_KEY_HOME = "home_data_v8";
const CACHE_KEY_BOOTSTRAP = "bootstrap_data_v2";
const PROP_HIDE_AMOUNTS = "HIDE_AMOUNTS";
const PROP_DARK_MODE = "DARK_MODE";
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

function normalizeCategory_(value) {
  const category = String(value || "").trim();
  const key = category.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  if (["food", "food and drink", "food and drinks", "food and dining", "food dining", "dining", "drinks"].includes(key)) return "Food & Drinks";
  if (["household supplies", "household supply", "household and personal care", "laundry", "overseas china"].includes(key) || /^(洗衣粉|洗衣液|柔顺剂|洗洁精|抽纸|面巾纸)/.test(category)) return "Household Items";
  if (["beauty and personal care", "beauty personal care"].includes(key) || /^洗发水/.test(category)) return "Personal Care";
  if (["utilities", "bills", "bill and utilities"].includes(key)) return "Bills & Utilities";
  if (["pet care and supplies", "pet care", "pet supplies", "pets", "pets and cats", "cats"].includes(key)) return "Cats";
  if (["salary", "13th month pay"].includes(key)) return "Salary / Income";
  if (key === "money transfer") return "Personal Transfer";
  return category;
}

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

const CACHE_CHUNK_SIZE_ = 90000;

function getChunkedCache_(cache, key) {
  const raw = cache.get(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.__chunks === "number" && parsed.__chunks > 0) {
      const chunkKeys = [];
      for (let i = 0; i < parsed.__chunks; i++) {
        chunkKeys.push(key + "_chunk_" + i);
      }
      const chunks = cache.getAll(chunkKeys);
      let joined = "";
      for (let i = 0; i < chunkKeys.length; i++) {
        if (!chunks[chunkKeys[i]]) return null;
        joined += chunks[chunkKeys[i]];
      }
      return JSON.parse(joined);
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

function putChunkedCache_(cache, key, obj, ttl) {
  try {
    const json = JSON.stringify(obj);
    if (json.length <= CACHE_CHUNK_SIZE_) {
      cache.put(key, json, ttl);
      return;
    }
    const count = Math.ceil(json.length / CACHE_CHUNK_SIZE_);
    const entries = {};
    entries[key] = JSON.stringify({ __chunks: count });
    for (let i = 0; i < count; i++) {
      entries[key + "_chunk_" + i] = json.slice(
        i * CACHE_CHUNK_SIZE_,
        (i + 1) * CACHE_CHUNK_SIZE_,
      );
    }
    cache.putAll(entries, ttl);
  } catch (_) {}
}

function invalidateDataCaches_() {
  try {
    const keys = [CACHE_KEY_HOME, CACHE_KEY_BOOTSTRAP];
    for (let i = 0; i < 8; i++) {
      keys.push(CACHE_KEY_HOME + "_chunk_" + i);
      keys.push(CACHE_KEY_BOOTSTRAP + "_chunk_" + i);
    }
    CacheService.getScriptCache().removeAll(keys);
  } catch (_) {}
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getEvaluatedHtml_(routeKey) {
  const normalizedRoute = routeKey === "form" || routeKey === "ExpenseForm" ? "form" : "home";
  const cache = CacheService.getScriptCache();
  const cacheKey = "page_html_v" + HTML_CACHE_VERSION + "_" + normalizedRoute;
  const cachedHtml = cache.get(cacheKey);
  if (cachedHtml) return cachedHtml;

  const rawHtml = HtmlService.createHtmlOutputFromFile("App").getContent();
  const html = rawHtml.replace(
    'id="root"',
    'id="root" data-initial-route="' + normalizedRoute + '"',
  );
  try {
    cache.put(cacheKey, html, CACHE_TTL_HTML);
  } catch (_) {}
  return html;
}

function renderPage(routeKey, title) {
  return HtmlService.createHtmlOutput(getEvaluatedHtml_(routeKey))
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

function onEdit(e) {
  if (!e || !e.range) return;
  const range = e.range;
  const sheet = range.getSheet();
  const row = range.getRow();
  const column = range.getColumn();

  if (sheet.getName() === SHEET_EXPENSES && row >= FIRST_DATA_ROW && column <= 11) {
    ensureActivityTimestampColumn_(sheet);
    const statusWasEdited = column <= 7 && column + range.getNumColumns() - 1 >= 7;
    if (statusWasEdited) {
      const lastEditedRow = row + range.getNumRows() - 1;
      const timestamps = Array.from({ length: lastEditedRow - row + 1 }, () => [new Date()]);
      sheet.getRange(row, 12, timestamps.length, 1).setValues(timestamps);
    }
    invalidateDataCaches_();
    return;
  }

  if (sheet.getName() === SHEET_SOURCES && row >= SOURCES_FIRST_ROW && column <= 4) {
    ensureSourceReconcileColumn_(sheet);
    if (column <= 3 && column + range.getNumColumns() - 1 >= 3) {
      const lastEditedRow = row + range.getNumRows() - 1;
      const timestamps = Array.from({ length: lastEditedRow - row + 1 }, () => [new Date()]);
      sheet.getRange(row, 6, timestamps.length, 1).setValues(timestamps);
    }
    invalidateDataCaches_();
  }
}

function ensureActivityTimestampColumn_(sheet) {
  const cache = CacheService.getScriptCache();
  if (cache.get("activity_col_ok")) return;
  if (!sheet.getRange(HEADER_ROW, 12).getValue()) {
    sheet.getRange(HEADER_ROW, 12).setValue("Activity Updated At");
    sheet.getRange(FIRST_DATA_ROW, 12, sheet.getMaxRows() - HEADER_ROW, 1)
      .setNumberFormat("yyyy-mm-dd hh:mm:ss");
  }
  try {
    cache.put("activity_col_ok", "1", 21600);
  } catch (_) {}
}

function ensureDeadlineColumn_(sheet) {
  const cache = CacheService.getScriptCache();
  if (cache.get("deadline_col_ok")) return;
  if (!sheet.getRange(HEADER_ROW, 13).getValue()) {
    sheet.getRange(HEADER_ROW, 13).setValue("Deadline");
    sheet.getRange(FIRST_DATA_ROW, 13, sheet.getMaxRows() - HEADER_ROW, 1)
      .setNumberFormat("yyyy-mm-dd");
  }
  try {
    cache.put("deadline_col_ok", "1", 21600);
  } catch (_) {}
}

function ensureSourceReconcileColumn_(sheet) {
  if (!sheet.getRange(4, 6).getValue()) {
    sheet.getRange(4, 6).setValue("balanceAsOf");
    sheet.getRange(SOURCES_FIRST_ROW, 6, sheet.getMaxRows() - SOURCES_FIRST_ROW + 1, 1)
      .setNumberFormat("yyyy-mm-dd hh:mm:ss");
  }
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
    home: { route: "home", title: "Expenses" },
    form: { route: "form", title: "New Entry" },
  };
  const target = routes[page] || routes.home;
  return renderPage(target.route, target.title);
}

function getPageHtml(pageName) {
  return getEvaluatedHtml_(pageName === "form" ? "form" : "home");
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
      const hours = shifted.getUTCHours();
      const minutes = shifted.getUTCMinutes();
      const seconds = shifted.getUTCSeconds();
      const hasTime = hours !== 0 || minutes !== 0 || seconds !== 0;
      let timeIso = "";
      let timeLabel = "";
      if (hasTime) {
        timeIso = String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
        const period = hours >= 12 ? "PM" : "AM";
        const hour12 = hours % 12 || 12;
        timeLabel = hour12 + ":" + String(minutes).padStart(2, "0") + " " + period;
      }
      return {
        iso: year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0"),
        label: MONTH_SHORT[month] + " " + day,
        timeIso: timeIso,
        timeLabel: timeLabel,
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
    let timeIso = "";
    let timeLabel = "";
    if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
      const formatted = fmt.formatRowDate(rawDate);
      sortDate = formatted.iso;
      dateLabel = formatted.label;
      timeIso = formatted.timeIso;
      timeLabel = formatted.timeLabel;
    } else if (rawDate !== "" && rawDate != null) {
      sortDate = String(rawDate).trim();
      dateLabel = sortDate;
    }

    const account = String(row[2] || "").trim() || "General";
    const storePlatform = String(row[4] || "").trim();
    const rawDeadline = row[12];
    let deadlineIso = "";
    if (rawDeadline instanceof Date && !isNaN(rawDeadline.getTime())) {
      deadlineIso = fmt.formatRowDate(rawDeadline).iso;
    } else if (rawDeadline !== "" && rawDeadline != null) {
      deadlineIso = String(rawDeadline).trim();
    }

    transactions.push({
      row: startRow + idx,
      dateIso: sortDate,
      dateLabel: dateLabel,
      timeIso: timeIso,
      timeLabel: timeLabel,
      description: description || "(Untitled)",
      account: account,
      source: account,
      category: normalizeCategory_(row[3]),
      storePlatform: storePlatform,
      seller: storePlatform,
      type: String(row[5] || "").trim() || "Expense",
      status: String(row[6] || "").trim() || "Paid",
      amount: amount,
      cashBalance: Number(row[8]) || 0,
      notes: String(row[10] || "").trim(),
      activityAt: parseSheetTimestamp_(row[11]),
      deadlineIso: deadlineIso,
    });
  }

  transactions.sort((a, b) => {
    if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? 1 : -1;
    if (a.timeIso !== b.timeIso) return (a.timeIso || "") < (b.timeIso || "") ? 1 : -1;
    return b.row - a.row;
  });
  return transactions;
}

function getHideAmountsPreference_() {
  return PropertiesService.getUserProperties().getProperty(PROP_HIDE_AMOUNTS) === "1";
}

function getDarkModePreference_() {
  return PropertiesService.getUserProperties().getProperty(PROP_DARK_MODE) === "1";
}

function getHomeDashboardData(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    processDueRecurringExpenses_();
    const cached = getChunkedCache_(cache, CACHE_KEY_HOME);
    if (cached) {
      cached.hideAmounts = getHideAmountsPreference_();
      cached.darkMode = getDarkModePreference_();
      return cached;
    }
  } else {
    processDueRecurringExpenses_();
  }

  const sheet = readExpenseSheet_();
  ensureActivityTimestampColumn_(sheet);
  ensureDeadlineColumn_(sheet);
  const fmt = createBatchDateFormatter_(getTimeZone_());
  const lastRow = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  const allValues = sheet.getRange(5, 1, lastRow - 4, 13).getValues();
  const summaryVals = allValues[0] || [];
  const toggleRow = allValues[1] || [];
  const dataRows = allValues.slice(FIRST_DATA_ROW - 5);

  const transactions = parseTransactionsFromRows_(dataRows, FIRST_DATA_ROW, fmt);
  const sources = computeSourcesWithBalances_(readSources_(), transactions);
  const availableCash = sources
    .filter((source) => source.type === "Spendable")
    .reduce((sum, source) => sum + (Number(source.currentBalance) || 0), 0);
  if (Math.abs((Number(summaryVals[0]) || 0) - availableCash) > 0.005) {
    sheet.getRange("A5").setValue(availableCash);
  }
  const savings = sources
    .filter((source) => source.type === "Savings")
    .reduce((sum, source) => sum + (Number(source.currentBalance) || 0), 0);
  const expected = Number(summaryVals[7]) || 0;
  const unpaid = Math.abs(Number(summaryVals[9]) || 0);
  const includeSavings = Boolean(toggleRow[10]);

  const now = new Date();
  const todayIso = fmt.formatRowDate(now).iso;
  const currentMonthPrefix = todayIso.slice(0, 7);
  const projectedUnpaid = transactions
    .filter(
      (tx) =>
        tx.type === "Expense" &&
        tx.status === "Unpaid" &&
        (!tx.deadlineIso || tx.deadlineIso.slice(0, 7) === currentMonthPrefix),
    )
    .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

  const projectedMonthEnd =
    (includeSavings ? availableCash + savings : availableCash) + expected - projectedUnpaid;

  const result = {
    monthLabel: fmt.formatMonthYear(now),
    todayIso: todayIso,
    hideAmounts: getHideAmountsPreference_(),
    darkMode: getDarkModePreference_(),
    kpis: {
      availableCash: availableCash,
      savings: savings,
      expected: expected,
      unpaid: unpaid,
      projectedMonthEnd: projectedMonthEnd,
      includeSavings: includeSavings,
    },
    balances: [],
    sources: sources,
    transactions: transactions,
  };

  putChunkedCache_(cache, CACHE_KEY_HOME, result, CACHE_TTL_HOME);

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
    invalidateDataCaches_();
    const updated = getHomeDashboardData(true);

    return {
      includeSavings: flag,
      projectedMonthEnd: updated.kpis.projectedMonthEnd,
    };
  } finally {
    lock.releaseLock();
  }
}

function setHideAmounts(hideAmounts) {
  const flag = Boolean(hideAmounts);
  PropertiesService.getUserProperties().setProperty(PROP_HIDE_AMOUNTS, flag ? "1" : "0");
  invalidateDataCaches_();
  return {
    hideAmounts: flag,
  };
}

function setDarkMode(darkMode) {
  const flag = Boolean(darkMode);
  PropertiesService.getUserProperties().setProperty(PROP_DARK_MODE, flag ? "1" : "0");
  invalidateDataCaches_();
  return {
    darkMode: flag,
  };
}

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
}

function markTransactionPaid(rowNumber) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = readExpenseSheet_();
    ensureActivityTimestampColumn_(sheet);
    ensureDeadlineColumn_(sheet);
    const row = Number(rowNumber);
    if (row < FIRST_DATA_ROW) throw new Error("Invalid row");

    sheet.getRange(row, 7).setValue("Paid");
    sheet.getRange(row, 12).setValue(new Date());
    sheet.getRange(row, 13).clearContent();
    invalidateDataCaches_();
    return { success: true, row: row };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
}

function getAppBootstrapData(forceRefresh) {
  const tz = getTimeZone_();
  const todayStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const cache = CacheService.getScriptCache();

  if (!forceRefresh) {
    const cached = getChunkedCache_(cache, CACHE_KEY_BOOTSTRAP);
    if (cached) {
      cached.today = todayStr;
      return cached;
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
    "Cats",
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
        const cat = normalizeCategory_(row[1]);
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
    const cat = normalizeCategory_(r[3]);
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
    const cat = normalizeCategory_(r[3]);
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

  putChunkedCache_(cache, CACHE_KEY_BOOTSTRAP, result, CACHE_TTL_BOOTSTRAP);

  return result;
}

function findLastPopulatedRowInfo_(sheet) {
  const maxCheckRow = Math.max(sheet.getLastRow(), 50);
  const colABValues = sheet
    .getRange(FIRST_DATA_ROW, 1, maxCheckRow - FIRST_DATA_ROW + 1, 2)
    .getValues();

  for (let i = colABValues.length - 1; i >= 0; i--) {
    if (
      String(colABValues[i][0] || "").trim() !== "" ||
      String(colABValues[i][1] || "").trim() !== ""
    ) {
      return {
        row: FIRST_DATA_ROW + i,
        lastDate: colABValues[i][0],
      };
    }
  }
  return { row: HEADER_ROW, lastDate: null };
}

function findLastPopulatedRow_(sheet) {
  return findLastPopulatedRowInfo_(sheet).row;
}

function buildEntryRowValues_(targetRow, payload, activityAt) {
  const parts = String(payload.date || "").split("-");
  const timeParts = String(payload.time || "").trim().split(":");
  const hasTime =
    timeParts.length >= 2 &&
    timeParts[0] !== "" &&
    timeParts[1] !== "" &&
    !isNaN(Number(timeParts[0])) &&
    !isNaN(Number(timeParts[1]));
  const entryDate =
    parts.length === 3
      ? new Date(
          Number(parts[0]),
          Number(parts[1]) - 1,
          Number(parts[2]),
          hasTime ? Number(timeParts[0]) : 0,
          hasTime ? Number(timeParts[1]) : 0,
          0,
        )
      : new Date();

  const description = String(payload.description || "").trim();
  const account = String(payload.account ?? payload.source ?? "").trim();
  const category = normalizeCategory_(payload.category);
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

  let deadlineVal = "";
  if (entryType === "Expense" && entryStatus === "Unpaid" && payload.deadline) {
    const dParts = String(payload.deadline).trim().split("-");
    if (dParts.length === 3) {
      const parsedDeadline = new Date(
        Number(dParts[0]),
        Number(dParts[1]) - 1,
        Number(dParts[2]),
        0,
        0,
        0,
      );
      if (!isNaN(parsedDeadline.getTime())) {
        deadlineVal = parsedDeadline;
      }
    }
  }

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
      activityAt === undefined ? new Date() : activityAt,
      deadlineVal,
    ],
  };
}

function syncSummaryFormulas_(sheet, lastRow) {
  if (lastRow <= 117) return;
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
    ensureActivityTimestampColumn_(sheet);
    ensureDeadlineColumn_(sheet);
    const lastInfo = findLastPopulatedRowInfo_(sheet);
    const lastPopulatedRow = lastInfo.row;
    const templateRow = Math.max(lastPopulatedRow, FIRST_DATA_ROW);
    const firstNewRow = lastPopulatedRow + 1;
    if (firstNewRow > sheet.getMaxRows()) {
      sheet.insertRowAfter(lastPopulatedRow);
    }

    const lastExistingDateVal =
      lastPopulatedRow >= FIRST_DATA_ROW ? lastInfo.lastDate : null;

    const sourceRange = sheet.getRange(templateRow, 1, 1, 13);
    const targetRange = sheet.getRange(firstNewRow, 1, 1, 13);
    sourceRange.copyTo(targetRange, SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);

    const built = buildEntryRowValues_(firstNewRow, payload);
    targetRange.setValues([built.rowValues]);
    syncSummaryFormulas_(sheet, firstNewRow);

    if (payload.recurring && payload.recurringUntil) {
      saveRecurringRule_(payload, built);
    }

    const needsSort =
      lastExistingDateVal instanceof Date &&
      built.rowValues[0] instanceof Date &&
      built.rowValues[0].getTime() < lastExistingDateVal.getTime();

    if (needsSort) {
      sortExpensesByDate(sheet, firstNewRow);
    } else {
      invalidateDataCaches_();
    }

    return {
      success: true,
      row: firstNewRow,
      description: built.description,
      amount: built.amount,
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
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
    ensureActivityTimestampColumn_(sheet);
    ensureDeadlineColumn_(sheet);
    const previousRow = sheet.getRange(row, 1, 1, 13).getValues()[0];
    const previousStatus = String(previousRow[6] || "");
    const previousActivityAt = previousRow[11];
    const nextStatus = String(payload.status || "Paid");
    const activityAt = previousStatus !== nextStatus ? new Date() : previousActivityAt;
    const built = buildEntryRowValues_(row, payload, activityAt);
    sheet.getRange(row, 1, 1, 13).setValues([built.rowValues]);

    const prevDate = previousRow[0] instanceof Date ? previousRow[0].getTime() : null;
    const nextDate = built.rowValues[0] instanceof Date ? built.rowValues[0].getTime() : null;
    if (prevDate !== nextDate) {
      sortExpensesByDate(sheet, findLastPopulatedRow_(sheet));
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

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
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
      sheet.getRange(row, 11, 1, 3).clearContent();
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

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
}

function sortExpensesByDate(existingSheet, lastPopulatedRow) {
  const sheet = existingSheet || readExpenseSheet_();
  const lastRow = Math.max(
    Number(lastPopulatedRow) || findLastPopulatedRow_(sheet),
    FIRST_DATA_ROW,
  );
  if (lastRow > FIRST_DATA_ROW) {
    sheet
      .getRange(FIRST_DATA_ROW, 1, lastRow - FIRST_DATA_ROW + 1, 13)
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
    .getRange(SOURCES_FIRST_ROW, 1, lastRow - SOURCES_FIRST_ROW + 1, 6)
    .getValues();
  const sources = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const id = String(row[0] || "").trim();
    const name = String(row[1] || "").trim();
    if (!id && !name) continue;

    const rawBalance = row[2];
    const currentBalance =
      typeof rawBalance === "number"
        ? rawBalance
        : Number(String(rawBalance || "0").replace(/[^0-9.-]/g, "")) || 0;
    const rawType = String(row[3] || "").trim();
    const type = rawType === "Savings" ? "Savings" : "Spendable";

    sources.push({
      rowNumber: SOURCES_FIRST_ROW + i,
      id: id || "src_" + name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      name: name || id,
      currentBalance: currentBalance,
      type: type,
      updatedAt: row[4] ? String(row[4]) : "",
      balanceAsOf: parseSheetTimestamp_(row[5]),
    });
  }
  return sources;
}

function parseSheetTimestamp_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) return value.getTime();
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round((value - 25569) * 86400000);
  }
  if (value == null || value === "") return 0;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

function transactionBalanceDelta_(tx) {
  const status = String(tx.status || "").trim();
  if (status !== "Paid" && status !== "On Hand") return 0;
  const type = String(tx.type || "Expense").trim();
  if (type === "Starting Cash" || /^current balance\s*[—-]/i.test(tx.description || "")) return 0;
  const amount = Math.abs(Number(tx.amount) || 0);
  return type === "Expense" ? -amount : amount;
}

function computeSourcesWithBalances_(sources, transactions) {
  const allTransactions = transactions || [];
  return sources.map((src) => {
    const matching = allTransactions.filter((tx) => tx.account === src.name);
    const isReconciled = src.balanceAsOf > 0;
    const afterReconcile = isReconciled
      ? matching.filter((tx) => tx.activityAt > src.balanceAsOf)
      : matching;
    const adjustment = afterReconcile.reduce((sum, tx) => sum + transactionBalanceDelta_(tx), 0);
    return {
      id: src.id,
      name: src.name,
      currentBalance: src.currentBalance + adjustment,
      type: src.type,
      updatedAt: src.updatedAt,
    };
  });
}

function getSources() {
  return getHomeDashboardData(false).sources || [];
}

function upsertSource(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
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
  const existingSources = readSources_();
  const targetId = String((payload && payload.id) || "").trim();

  let match = existingSources.find(
    (s) => (targetId && s.id === targetId) || s.name.toLowerCase() === name.toLowerCase()
  );

  const currentBalance = Number.isFinite(desiredCurrent)
    ? desiredCurrent
    : match ? match.currentBalance : 0;
  const now = new Date();
  const tz = getTimeZone_();
  const nowStr = Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm:ss");
  const id = (match && match.id) || targetId || "src_" + name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const savedSource = {
    id: id,
    name: name,
    currentBalance: currentBalance,
    type: type,
    updatedAt: nowStr,
  };

  let balanceAsOf = now;
  const logDiff = payload && payload.logDiff;
  const logAmount = logDiff ? Math.abs(Number(logDiff.amount) || 0) : 0;
  if (logDiff && logAmount >= 0.005) {
    const entryType = logDiff.type === "Expense" ? "Expense" : "Income";
    const reason = String(logDiff.reason || (entryType === "Income" ? "Interest" : "Adjustment")).trim();
    const expSheet = readExpenseSheet_();
    ensureActivityTimestampColumn_(expSheet);
    ensureDeadlineColumn_(expSheet);
    const lastInfo = findLastPopulatedRowInfo_(expSheet);
    const lastPopulatedRow = lastInfo.row;
    const templateRow = Math.max(lastPopulatedRow, FIRST_DATA_ROW);
    const firstNewRow = lastPopulatedRow + 1;
    if (firstNewRow > expSheet.getMaxRows()) {
      expSheet.insertRowAfter(lastPopulatedRow);
    }

    const sourceRange = expSheet.getRange(templateRow, 1, 1, 13);
    const targetRange = expSheet.getRange(firstNewRow, 1, 1, 13);
    sourceRange.copyTo(targetRange, SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);

    const entryTime = new Date(now.getTime() - 1000);
    const built = buildEntryRowValues_(
      firstNewRow,
      {
        date: String(logDiff.date || Utilities.formatDate(entryTime, tz, "yyyy-MM-dd")),
        time: Utilities.formatDate(entryTime, tz, "HH:mm"),
        description: name + " " + reason,
        account: name,
        category: entryType === "Income" ? (reason === "Interest" ? "Salary / Income" : "Other Income") : "Adjustment",
        storePlatform: name,
        type: entryType,
        status: "Paid",
        amount: logAmount,
        notes: "Logged while reconciling " + name + " balance",
      },
      entryTime,
    );
    targetRange.setValues([built.rowValues]);
    syncSummaryFormulas_(expSheet, firstNewRow);

    const lastExistingDateVal =
      lastPopulatedRow >= FIRST_DATA_ROW ? lastInfo.lastDate : null;
    if (
      lastExistingDateVal instanceof Date &&
      built.rowValues[0] instanceof Date &&
      built.rowValues[0].getTime() < lastExistingDateVal.getTime()
    ) {
      sortExpensesByDate(expSheet, firstNewRow);
    }

    // Stamp balanceAsOf after the logged adjustment so it is not double-counted
    balanceAsOf = new Date(entryTime.getTime() + 2000);
  }

  ensureSourceReconcileColumn_(sheet);
  if (match) {
    sheet.getRange(match.rowNumber, 1, 1, 6).setValues([[id, name, currentBalance, type, nowStr, balanceAsOf]]);
  } else {
    const nextRow = Math.max(sheet.getLastRow() + 1, SOURCES_FIRST_ROW);
    sheet.getRange(nextRow, 1, 1, 6).setValues([[id, name, currentBalance, type, nowStr, balanceAsOf]]);
  }

  invalidateDataCaches_();
  const result = existingSources.map((source) => ({
    id: source.id,
    name: source.id === (match && match.id) ? name : source.name,
    currentBalance: source.id === (match && match.id) ? currentBalance : source.currentBalance,
    type: source.id === (match && match.id) ? type : source.type,
    updatedAt: source.id === (match && match.id) ? nowStr : source.updatedAt,
  }));
  if (!match) result.push(savedSource);
  return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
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

function getRecurringSheet_(createIfMissing) {
  const wb = getWorkbook_();
  let sheet = wb.getSheetByName(SHEET_RECURRING);
  if (!sheet && createIfMissing) {
    sheet = wb.insertSheet(SHEET_RECURRING);
    sheet
      .getRange(1, 1, 1, 13)
      .setValues([[
        "ID",
        "Description",
        "Account",
        "Category",
        "Store / Platform",
        "Type",
        "Amount",
        "Quantity",
        "Notes",
        "Billing Day",
        "Repeat Until",
        "Last Generated Month",
        "Active",
      ]]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function saveRecurringRule_(payload, built) {
  const startDate = built && built.rowValues && built.rowValues[0] instanceof Date
    ? built.rowValues[0]
    : new Date(String(payload.date || "") + "T00:00:00");
  if (isNaN(startDate.getTime())) return;

  const tz = getTimeZone_();
  const startMonthKey = Utilities.formatDate(startDate, tz, "yyyy-MM");
  const billingDay = startDate.getDate();
  const sheet = getRecurringSheet_(true);
  const targetRow = Math.max(sheet.getLastRow() + 1, RECURRING_FIRST_ROW);
  const id = "rec-" + Date.now().toString(36);

  sheet.getRange(targetRow, 1, 1, 13).setValues([[
    id,
    built ? built.description : String(payload.description || "").trim(),
    String(payload.account || payload.source || "").trim(),
    normalizeCategory_(payload.category),
    String(payload.storePlatform || payload.seller || "").trim(),
    String(payload.type || "Expense"),
    built ? built.amount : Number(payload.amount) || 0,
    Number(payload.quantity) || 1,
    String(payload.notes || "").trim(),
    billingDay,
    String(payload.recurringUntil || "").trim(),
    startMonthKey,
    true,
  ]]);

  try {
    CacheService.getScriptCache().remove("recurring_checked_" + Utilities.formatDate(new Date(), tz, "yyyy-MM"));
  } catch (_) {}
}

function processDueRecurringExpenses_() {
  const tz = getTimeZone_();
  const now = new Date();
  const currentMonthKey = Utilities.formatDate(now, tz, "yyyy-MM");
  const cacheKey = "recurring_checked_" + currentMonthKey;
  const cache = CacheService.getScriptCache();
  if (cache.get(cacheKey)) return;

  const recSheet = getRecurringSheet_(false);
  if (!recSheet || recSheet.getLastRow() < RECURRING_FIRST_ROW) {
    try { cache.put(cacheKey, "1", 3600); } catch (_) {}
    return;
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;

  try {
    const lastRow = recSheet.getLastRow();
    if (lastRow < RECURRING_FIRST_ROW) {
      try { cache.put(cacheKey, "1", 3600); } catch (_) {}
      return;
    }

    const rows = recSheet
      .getRange(RECURRING_FIRST_ROW, 1, lastRow - RECURRING_FIRST_ROW + 1, 13)
      .getValues();

    const curParts = currentMonthKey.split("-");
    const curTotalMonths = Number(curParts[0]) * 12 + (Number(curParts[1]) - 1);

    const toInsert = [];
    const updatedMonths = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const active = r[12] === true || String(r[12]).toUpperCase() === "TRUE";
      if (!active) continue;

      const lastGen = String(r[11] || "").trim();
      const untilRaw = r[10] instanceof Date
        ? Utilities.formatDate(r[10], tz, "yyyy-MM-dd")
        : String(r[10] || "").trim();
      if (!lastGen || !untilRaw) continue;

      const untilDate = new Date(untilRaw + "T23:59:59");
      if (isNaN(untilDate.getTime())) continue;

      const genParts = lastGen.split("-");
      if (genParts.length !== 2) continue;
      let nextTotalMonths = Number(genParts[0]) * 12 + (Number(genParts[1]) - 1) + 1;
      const billingDay = Math.min(31, Math.max(1, Number(r[9]) || 1));

      let latestMonthForRule = lastGen;
      while (nextTotalMonths <= curTotalMonths) {
        const y = Math.floor(nextTotalMonths / 12);
        const m = nextTotalMonths % 12;
        const maxDay = new Date(y, m + 1, 0).getDate();
        const d = Math.min(billingDay, maxDay);
        const candidate = new Date(y, m, d, 0, 0, 0);
        if (candidate > untilDate) break;

        const iso = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
        toInsert.push({
          date: iso,
          description: String(r[1] || "").trim(),
          account: String(r[2] || "").trim(),
          category: String(r[3] || "").trim(),
          storePlatform: String(r[4] || "").trim(),
          type: String(r[5] || "Expense"),
          status: "Unpaid",
          amount: Number(r[6]) || 0,
          quantity: Number(r[7]) || 1,
          notes: String(r[8] || "").trim(),
        });
        latestMonthForRule = y + "-" + String(m + 1).padStart(2, "0");
        nextTotalMonths++;
      }

      if (latestMonthForRule !== lastGen) {
        updatedMonths.push({ row: RECURRING_FIRST_ROW + i, monthKey: latestMonthForRule });
      }
    }

    if (toInsert.length > 0) {
      const expSheet = readExpenseSheet_();
      ensureActivityTimestampColumn_(expSheet);
      ensureDeadlineColumn_(expSheet);
      const lastPopulatedRow = findLastPopulatedRow_(expSheet);
      const templateRow = Math.max(lastPopulatedRow, FIRST_DATA_ROW);
      const firstNewRow = lastPopulatedRow + 1;
      const lastTargetRow = lastPopulatedRow + toInsert.length;

      if (lastTargetRow > expSheet.getMaxRows()) {
        expSheet.insertRowsAfter(expSheet.getMaxRows(), lastTargetRow - expSheet.getMaxRows());
      }

      const sourceRange = expSheet.getRange(templateRow, 1, 1, 13);
      const targetRange = expSheet.getRange(firstNewRow, 1, toInsert.length, 13);
      sourceRange.copyTo(targetRange, SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);

      const rowsValues = toInsert.map((p, idx) => buildEntryRowValues_(firstNewRow + idx, p).rowValues);
      targetRange.setValues(rowsValues);
      syncSummaryFormulas_(expSheet, lastTargetRow);
      sortExpensesByDate(expSheet, lastTargetRow);

      for (let j = 0; j < updatedMonths.length; j++) {
        recSheet.getRange(updatedMonths[j].row, 12).setValue(updatedMonths[j].monthKey);
      }
    }

    try { cache.put(cacheKey, "1", 3600); } catch (_) {}
  } finally {
    lock.releaseLock();
  }
}

/**
 * Parses an uploaded transaction/receipt screenshot using Gemini Vision API.
 * Reads GEMINI_API_KEY from Apps Script Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts)) ? context.accounts : [];
  const categories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const today = (context && context.today) ? context.today : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");

  const promptText = [
    "Extract transaction details from this payment/receipt screenshot into a single JSON object.",
    "Return ONLY valid JSON with these exact keys:",
    '- "amount": number (positive numeric amount, no currency symbol)',
    '- "date": string (YYYY-MM-DD, fallback to "' + today + '" if not visible)',
    '- "time": string (HH:mm 24-hour format, or "" if not visible)',
    '- "description": string (concise description, e.g. "Transfer to <Recipient>" or merchant/store name)',
    '- "account": string (source bank/wallet/account used to pay; prefer matching one of: ' + JSON.stringify(accounts) + ')',
    '- "category": string (best match from: ' + JSON.stringify(categories) + ', or "" if unsure)',
    '- "storePlatform": string (destination bank/e-wallet/platform/store, e.g. "GCash", "Shopee", or "")',
    '- "type": string ("Expense", "Income", or "Savings"; default "Expense")',
    '- "status": string ("Paid", "Unpaid", or "Expected"; ALWAYS use "Unpaid" for any "Credit Card" / "Credit Card Transaction" or if it shows "Posting in Progress", "Pending", or "Processing"; otherwise default "Paid")',
    '- "notes": string (include reference number, transfer method, recipient account/number if visible, e.g. "Ref: 599908 | InstaPay to Ashley Manalo (GCash 09995240285)")',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey);
  const payload = {
    contents: [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload);
  if (code < 200 || code >= 300) {
    if (code === 503 || code === 429) {
      throw new Error("Receipt scanner is temporarily busy. Please try again in a few seconds.");
    }
    throw new Error("Gemini API error (" + code + "): " + body.slice(0, 300));
  }

  const json = JSON.parse(body);
  const rawText = json && json.candidates && json.candidates[0] &&
    json.candidates[0].content && json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;

  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsed = JSON.parse(rawText);
  return {
    amount: Number(parsed.amount) || 0,
    date: String(parsed.date || today),
    time: String(parsed.time || ""),
    description: String(parsed.description || ""),
    account: String(parsed.account || ""),
    category: String(parsed.category || ""),
    storePlatform: String(parsed.storePlatform || ""),
    type: String(parsed.type || "Expense"),
    status: String(parsed.status || "Paid"),
    notes: String(parsed.notes || ""),
  };
}

function fetchGeminiWithRetry_(url, payload) {
  const retryable = { 429: true, 500: true, 502: true, 503: true, 504: true };
  const maxAttempts = 3;
  let lastCode = 0;
  let lastBody = "";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
    lastCode = res.getResponseCode();
    lastBody = res.getContentText();

    if (lastCode >= 200 && lastCode < 300) {
      return { code: lastCode, body: lastBody };
    }
    if (!retryable[lastCode] || attempt === maxAttempts) {
      break;
    }
    Utilities.sleep(1000 * attempt);
  }

  return { code: lastCode, body: lastBody };
}

function getCustomCategories_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty("CUSTOM_CATEGORIES");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomCategories_(list) {
  const unique = [];
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const name = String(list[i] || "").trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      unique.push(name);
    }
  }
  PropertiesService.getScriptProperties().setProperty("CUSTOM_CATEGORIES", JSON.stringify(unique));
  return unique;
}

function addCategory(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Category name is required.");
  const list = getCustomCategories_();
  if (!list.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    list.push(trimmed);
    saveCustomCategories_(list);
  }
  return { ok: true, name: trimmed, categories: getCustomCategories_() };
}

function renameCategory(oldName, newName) {
  const from = String(oldName || "").trim();
  const to = String(newName || "").trim();
  if (!from || !to) throw new Error("Both old and new category names are required.");
  const fromKey = from.toLowerCase();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME_EXPENSES);
  let updatedCount = 0;
  if (sheet && sheet.getLastRow() >= FIRST_DATA_ROW) {
    const numRows = sheet.getLastRow() - FIRST_DATA_ROW + 1;
    const range = sheet.getRange(FIRST_DATA_ROW, 4, numRows, 1);
    const values = range.getValues();
    let changed = false;
    for (let i = 0; i < values.length; i++) {
      const current = String(values[i][0] || "").trim();
      if (current.toLowerCase() === fromKey) {
        values[i][0] = to;
        updatedCount++;
        changed = true;
      }
    }
    if (changed) range.setValues(values);
  }

  const list = getCustomCategories_().map((c) => (c.toLowerCase() === fromKey ? to : c));
  saveCustomCategories_(list);
  return { ok: true, oldName: from, newName: to, updatedCount: updatedCount };
}

function deleteCategory(name) {
  const target = String(name || "").trim();
  if (!target) throw new Error("Category name is required.");
  const targetKey = target.toLowerCase();

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME_EXPENSES);
  let updatedCount = 0;
  if (sheet && sheet.getLastRow() >= FIRST_DATA_ROW) {
    const numRows = sheet.getLastRow() - FIRST_DATA_ROW + 1;
    const range = sheet.getRange(FIRST_DATA_ROW, 4, numRows, 1);
    const values = range.getValues();
    let changed = false;
    for (let i = 0; i < values.length; i++) {
      const current = String(values[i][0] || "").trim();
      if (current.toLowerCase() === targetKey) {
        values[i][0] = "Uncategorized";
        updatedCount++;
        changed = true;
      }
    }
    if (changed) range.setValues(values);
  }

  const list = getCustomCategories_().filter((c) => c.toLowerCase() !== targetKey);
  saveCustomCategories_(list);
  return { ok: true, deleted: target, reassignedTo: "Uncategorized", updatedCount: updatedCount };
}
