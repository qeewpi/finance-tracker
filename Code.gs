const SPREADSHEET_ID = "1zGsdHthSIj3ssypEpSt0McRdNKK0bRrIoQwW70Uk6jA";
const SHEET_EXPENSES = "Monthly Expenses";
const SHEET_CATALOG = "Catalog Lookup";
const SHEET_SOURCES = "Sources";
const SHEET_RECURRING = "Recurring";
const SHEET_BUDGETS = "Budgets";
const HEADER_ROW = 8;
const FIRST_DATA_ROW = 9;
const SOURCES_FIRST_ROW = 5;
const RECURRING_FIRST_ROW = 2;
const CACHE_TTL_HTML = 300;
const HTML_CACHE_VERSION = 151;
const CACHE_TTL_BOOTSTRAP = 300;
const CACHE_TTL_HOME = 300;
const CACHE_TTL_CATALOG = 1800;
const CACHE_KEY_HOME = "home_data_v15";
const CACHE_KEY_BOOTSTRAP = "bootstrap_data_v7";
const CACHE_KEY_CATALOG = "catalog_data_v2";
const PROP_HIDE_AMOUNTS = "HIDE_AMOUNTS";
const PROP_DARK_MODE = "DARK_MODE";
const PROP_CATEGORY_STYLES = "CATEGORY_STYLES";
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
  if (["groceries", "grocery", "supermarket"].includes(key)) return "Groceries";
  if (["transport", "transportation", "transport and delivery", "delivery", "commute", "ride", "rides"].includes(key)) return "Transport & Delivery";
  if (["household", "household items", "household supplies", "household supply", "household and lifestyle", "household and personal care", "laundry", "overseas china"].includes(key) || /^(洗衣粉|洗衣液|柔顺剂|洗洁精|抽纸|面巾纸)/.test(category)) return "Household Items";
  if (["personal care", "personal care and health", "beauty and personal care", "beauty personal care", "health", "healthcare", "skincare"].includes(key) || /^洗发水/.test(category)) return "Personal Care & Health";
  if (["shopping", "shopping and tech", "tech", "gadgets", "electronics", "apparel", "clothing"].includes(key)) return "Shopping & Tech";
  if (["leisure", "leisure and stays", "stays", "entertainment", "gaming", "outings"].includes(key)) return "Leisure & Stays";
  if (["gift", "gifts"].includes(key)) return "Gifts";
  if (["utilities", "bills", "bill and utilities", "bills and utilities", "subscriptions"].includes(key)) return "Bills & Utilities";
  if (["pet care and supplies", "pet care", "pet supplies", "pets", "pets and cats", "cats"].includes(key)) return "Cats";
  if (["salary", "13th month pay"].includes(key)) return "Salary / Income";
  if (key === "money transfer") return "Personal Transfer";
  return category;
}

function normalizeStatus_(value) {
  const s = String(value || "").trim();
  if (!s || s === "Paid" || s === "On Hand" || s === "Completed") return "Completed";
  if (s === "Unpaid" || s === "Expected" || s === "Pending") return "Pending";
  return s;
}

const STORE_PLATFORM_ACRONYMS_ = new Set([
  "PLDT", "DALI", "BPI", "BDO", "SM", "G2G", "M2", "KFC",
  "ATM", "BIR", "SSS", "NBI", "DFA", "LTO", "MRT", "LRT",
  "DOH", "PSA", "HQ",
]);

const STORE_PLATFORM_ALIASES_ = {
  "pinduoduo": "Pinduoduo",
  "pdd": "Pinduoduo",
  "meralco": "Meralco",
  "maynilad": "Maynilad",
  "pldt": "PLDT",
  "dali": "DALI",
  "move it": "Move It",
  "moveit": "Move It",
  "grab moveit": "Move It",
  "grab move it": "Move It",
  "llaollao": "llaollao",
  "llao llao": "llaollao",
  "llao ilao": "llaollao",
  "ilaoilao": "llaollao",
  "ilao ilao": "llaollao",
  "jco": "J.CO Donuts",
  "jco donuts": "J.CO Donuts",
  "j co": "J.CO Donuts",
  "j co donuts": "J.CO Donuts",
  "high mart": "High Mart",
  "highmart": "High Mart",
  "mala malatang": "Mala Malatang",
  "bench": "Bench",
  "mikalayaan": "Mikalayaan",
  "shopee spaylater": "Shopee SPayLater",
  "spaylater": "Shopee SPayLater",
  "shopee sloan": "Shopee SLoan",
  "sloan": "Shopee SLoan",
  "shopee food": "Shopee Food",
  "shopeefood": "Shopee Food",
  "tiktok shop": "TikTok Shop",
  "tiktok": "TikTok Shop",
  "local grocery": "Local Grocery",
  "local grocery store": "Local Grocery",
  "local grocery store user purchased": "Local Grocery",
  "local supermarket philippines": "Local Grocery",
  "local grocery supermarket": "Local Grocery",
  "7 eleven": "7-Eleven",
  "7eleven": "7-Eleven",
  "7 11": "7-Eleven",
  "g2g": "G2G",
  "m2": "M2",
  "gcash": "GCash",
  "maribank": "MariBank",
  "seabank": "MariBank",
  "maya": "Maya",
};

function normalizeStorePlatform_(value, existingOptions) {
  let cleaned = String(value || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  const dashIdx = cleaned.indexOf(" - ");
  if (dashIdx > 0) {
    const prefix = cleaned.slice(0, dashIdx).trim();
    const prefixKey = prefix.toLowerCase();
    if (
      prefixKey === "pinduoduo" ||
      prefixKey === "shopee" ||
      prefixKey === "lazada" ||
      prefixKey === "tiktok shop"
    ) {
      cleaned = prefix;
    }
  }

  const key = cleaned.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  if (STORE_PLATFORM_ALIASES_[key]) {
    return STORE_PLATFORM_ALIASES_[key];
  }

  if (Array.isArray(existingOptions)) {
    const lower = cleaned.toLowerCase();
    const matched = existingOptions.find((opt) => String(opt || "").trim().toLowerCase() === lower);
    if (matched) return String(matched).trim();
  }

  if (
    cleaned.length >= 4 &&
    cleaned === cleaned.toUpperCase() &&
    /[A-Z]/.test(cleaned) &&
    !STORE_PLATFORM_ACRONYMS_.has(cleaned)
  ) {
    return cleaned
      .split(" ")
      .map((word) => {
        if (!word) return "";
        if (STORE_PLATFORM_ACRONYMS_.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(" ");
  }

  return cleaned;
}

function buildSortedStorePlatforms_(countMap) {
  const entries = Object.keys(countMap || {}).map((k) => countMap[k]);
  entries.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });
  const list = [];
  const counts = {};
  for (let i = 0; i < entries.length; i++) {
    list.push(entries[i].name);
    if (entries[i].count > 0) {
      counts[entries[i].name] = entries[i].count;
    }
  }
  return { list: list, counts: counts };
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

function invalidateDataCaches_(includeCatalog) {
  try {
    const keys = [CACHE_KEY_HOME, CACHE_KEY_BOOTSTRAP];
    for (let i = 0; i < 8; i++) {
      keys.push(CACHE_KEY_HOME + "_chunk_" + i);
      keys.push(CACHE_KEY_BOOTSTRAP + "_chunk_" + i);
    }
    if (includeCatalog) {
      keys.push(CACHE_KEY_CATALOG);
      for (let i = 0; i < 4; i++) {
        keys.push(CACHE_KEY_CATALOG + "_chunk_" + i);
      }
    }
    CacheService.getScriptCache().removeAll(keys);
  } catch (_) {}
}

function getUserPrefs_() {
  const props = PropertiesService.getUserProperties().getProperties() || {};
  return {
    hideAmounts: props[PROP_HIDE_AMOUNTS] === "1",
    darkMode: props[PROP_DARK_MODE] === "1",
  };
}

function getScriptPrefs_() {
  const props = PropertiesService.getScriptProperties().getProperties() || {};
  let customCategories = [];
  let categoryStyles = {};
  try {
    const parsed = props.CUSTOM_CATEGORIES ? JSON.parse(props.CUSTOM_CATEGORIES) : [];
    customCategories = Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch (_) {}
  try {
    const parsed = props[PROP_CATEGORY_STYLES] ? JSON.parse(props[PROP_CATEGORY_STYLES]) : {};
    categoryStyles = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {}
  return { customCategories: customCategories, categoryStyles: categoryStyles };
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getEvaluatedHtml_(routeKey) {
  const normalizedRoute = routeKey === "form" || routeKey === "ExpenseForm" ? "form" : "home";
  const cache = CacheService.getScriptCache();
  const cacheKey = "page_html_v" + HTML_CACHE_VERSION + "_" + normalizedRoute;
  let html = cache.get(cacheKey);
  if (!html) {
    const rawHtml = HtmlService.createHtmlOutputFromFile("App").getContent();
    html = rawHtml.replace(
      'id="root"',
      'id="root" data-initial-route="' + normalizedRoute + '"',
    );
    try {
      cache.put(cacheKey, html, CACHE_TTL_HTML);
    } catch (_) {}
  }

  const userPrefs = getUserPrefs_();
  if (userPrefs.darkMode) {
    html = html.replace('<html lang="en">', '<html lang="en" class="dark">');
  }

  const cachedHome = getChunkedCache_(cache, CACHE_KEY_HOME);
  if (cachedHome) {
    cachedHome.hideAmounts = userPrefs.hideAmounts;
    cachedHome.darkMode = userPrefs.darkMode;
    const payload = { home: cachedHome };
    const cachedBootstrap = getChunkedCache_(cache, CACHE_KEY_BOOTSTRAP);
    if (cachedBootstrap) {
      cachedBootstrap.today = Utilities.formatDate(new Date(), getTimeZone_(), "yyyy-MM-dd");
      payload.bootstrap = cachedBootstrap;
    }
    const safeJson = JSON.stringify(payload)
      .replace(/</g, "\\u003c")
      .replace(/-->/g, "--\\u003e");
    const injectTag =
      '<script id="__ft_initial_data__" type="application/json">' +
      safeJson +
      "</script>";
    html = html.replace("</body>", injectTag + "</body>");
  }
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
    invalidateDataCaches_(false);
    return;
  }

  if (sheet.getName() === SHEET_CATALOG) {
    invalidateDataCaches_(true);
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
  const cache = CacheService.getScriptCache();
  if (cache.get("source_reconcile_col_ok")) return;
  if (!sheet.getRange(4, 6).getValue()) {
    sheet.getRange(4, 6).setValue("balanceAsOf");
    sheet.getRange(SOURCES_FIRST_ROW, 6, sheet.getMaxRows() - SOURCES_FIRST_ROW + 1, 1)
      .setNumberFormat("yyyy-mm-dd hh:mm:ss");
  }
  try {
    cache.put("source_reconcile_col_ok", "1", 21600);
  } catch (_) {}
}

function ensureSummaryFormulas_(sheet) {
  const cache = CacheService.getScriptCache();
  if (cache.get("summary_formulas_v2_ok")) return;
  sheet.getRange("C5").setFormula(`=SUMIF(Sources!D5:D, "Savings", Sources!C5:C)`);
  sheet.getRange("H5").setFormula(`=SUMIFS(H9:H, F9:F, "Income", G9:G, "Pending")`);
  sheet.getRange("J5").setFormula(`=SUMIFS(H9:H, F9:F, "Expense", G9:G, "Pending")`);
  try {
    cache.put("summary_formulas_v2_ok", "1", 21600);
  } catch (_) {}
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

function buildTransactionFromRow_(rowNum, row, fmt) {
  const rawDate = row[0];
  const description = String(row[1] || "").trim();
  const amount = Math.abs(Number(row[7]) || 0);
  if (!rawDate && !description && amount === 0) return null;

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
  const storePlatform = normalizeStorePlatform_(row[4]);
  const rawDeadline = row[12];
  let deadlineIso = "";
  if (rawDeadline instanceof Date && !isNaN(rawDeadline.getTime())) {
    deadlineIso = fmt.formatRowDate(rawDeadline).iso;
  } else if (rawDeadline !== "" && rawDeadline != null) {
    deadlineIso = String(rawDeadline).trim();
  }

  return {
    row: rowNum,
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
    status: normalizeStatus_(row[6]),
    amount: amount,
    cashBalance: Number(row[8]) || 0,
    notes: String(row[10] || "").trim(),
    activityAt: parseSheetTimestamp_(row[11]),
    deadlineIso: deadlineIso,
  };
}

function sortTransactionsList_(transactions) {
  transactions.sort((a, b) => {
    if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? 1 : -1;
    if ((a.timeIso || "") !== (b.timeIso || "")) return (a.timeIso || "") < (b.timeIso || "") ? 1 : -1;
    return b.row - a.row;
  });
  return transactions;
}

function parseTransactionsFromRows_(rows, startRow, fmt) {
  const transactions = [];
  for (let idx = 0; idx < rows.length; idx++) {
    const tx = buildTransactionFromRow_(startRow + idx, rows[idx], fmt);
    if (tx) transactions.push(tx);
  }
  return sortTransactionsList_(transactions);
}

function recomputeHomeMetrics_(home) {
  const transactions = home.transactions || [];
  const rawSources = (home.sources || []).map((src) => ({
    rowNumber: src.rowNumber,
    id: src.id,
    name: src.name,
    currentBalance: typeof src.baseBalance === "number" ? src.baseBalance : (Number(src.currentBalance) || 0),
    baseBalance: typeof src.baseBalance === "number" ? src.baseBalance : (Number(src.currentBalance) || 0),
    type: src.type,
    updatedAt: src.updatedAt || "",
    balanceAsOf: parseSheetTimestamp_(src.balanceAsOf),
  }));
  const sources = computeSourcesWithBalances_(rawSources, transactions);
  const availableCash = sources
    .filter((source) => source.type === "Spendable")
    .reduce((sum, source) => sum + (Number(source.currentBalance) || 0), 0);
  const savings = sources
    .filter((source) => source.type === "Savings")
    .reduce((sum, source) => sum + (Number(source.currentBalance) || 0), 0);

  let expected = 0;
  let unpaid = 0;
  let projectedUnpaid = 0;
  const currentMonthPrefix = String(home.todayIso || "").slice(0, 7);

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    if (normalizeStatus_(tx.status) !== "Pending") continue;
    const amt = Math.abs(Number(tx.amount) || 0);
    if (tx.type === "Income") {
      expected += amt;
    } else if (tx.type === "Expense") {
      unpaid += amt;
      if (!currentMonthPrefix || !tx.deadlineIso || tx.deadlineIso.slice(0, 7) === currentMonthPrefix) {
        projectedUnpaid += amt;
      }
    }
  }

  const includeSavings = Boolean(home.kpis && home.kpis.includeSavings);
  const projectedMonthEnd =
    (includeSavings ? availableCash + savings : availableCash) + expected - projectedUnpaid;

  home.sources = sources;
  home.kpis = {
    availableCash: availableCash,
    savings: savings,
    expected: expected,
    unpaid: unpaid,
    projectedMonthEnd: projectedMonthEnd,
    includeSavings: includeSavings,
  };
  return home;
}

function patchHomeAndBootstrapCaches_(homeMutator, bootstrapMutator) {
  const cache = CacheService.getScriptCache();
  let fellBack = false;

  if (typeof homeMutator === "function") {
    try {
      const cachedHome = getChunkedCache_(cache, CACHE_KEY_HOME);
      if (cachedHome) {
        const nextHome = homeMutator(cachedHome);
        if (nextHome === null) {
          fellBack = true;
        } else {
          recomputeHomeMetrics_(nextHome);
          putChunkedCache_(cache, CACHE_KEY_HOME, nextHome, CACHE_TTL_HOME);
        }
      }
    } catch (_) {
      fellBack = true;
    }
  }

  if (!fellBack && typeof bootstrapMutator === "function") {
    try {
      const cachedBoot = getChunkedCache_(cache, CACHE_KEY_BOOTSTRAP);
      if (cachedBoot) {
        const nextBoot = bootstrapMutator(cachedBoot);
        if (nextBoot === null) {
          fellBack = true;
        } else {
          putChunkedCache_(cache, CACHE_KEY_BOOTSTRAP, nextBoot, CACHE_TTL_BOOTSTRAP);
        }
      }
    } catch (_) {
      fellBack = true;
    }
  }

  if (fellBack) {
    invalidateDataCaches_(false);
  }
}

function prependRecentExpense_(boot, tx) {
  if (!tx) return boot;
  if (tx.category && !boot.categories.includes(tx.category)) {
    boot.categories.push(tx.category);
  }
  const normStore = normalizeStorePlatform_(tx.storePlatform, boot.storePlatforms);
  if (normStore) {
    boot.storePlatformCounts = boot.storePlatformCounts || {};
    const existingIdx = (boot.storePlatforms || []).findIndex(
      (s) => String(s || "").trim().toLowerCase() === normStore.toLowerCase(),
    );
    const canonicalName = existingIdx >= 0 ? boot.storePlatforms[existingIdx] : normStore;
    boot.storePlatformCounts[canonicalName] = (boot.storePlatformCounts[canonicalName] || 0) + 1;
    const countMap = {};
    (boot.storePlatforms || []).forEach((s) => {
      const k = String(s || "").trim().toLowerCase();
      if (k && !countMap[k]) {
        countMap[k] = { name: s, count: boot.storePlatformCounts[s] || 0 };
      }
    });
    if (!countMap[canonicalName.toLowerCase()]) {
      countMap[canonicalName.toLowerCase()] = {
        name: canonicalName,
        count: boot.storePlatformCounts[canonicalName] || 1,
      };
    }
    const sorted = buildSortedStorePlatforms_(countMap);
    boot.storePlatforms = sorted.list;
    boot.storePlatformCounts = sorted.counts;
    boot.sellers = sorted.list;
  }
  if (tx.type === "Expense" && tx.description) {
    const dedupKey = [
      tx.description.toLowerCase(),
      (tx.category || "").toLowerCase(),
      (normStore || "").toLowerCase(),
    ].join("|");
    const filtered = (boot.recentExpenses || []).filter((item) => {
      const k = [
        String(item.name || "").toLowerCase(),
        String(item.category || "").toLowerCase(),
        String(item.storePlatform || "").toLowerCase(),
      ].join("|");
      return k !== dedupKey;
    });
    filtered.unshift({
      name: tx.description,
      account: tx.account,
      category: tx.category,
      storePlatform: normStore,
      type: tx.type,
      status: tx.status,
      amount: tx.amount,
      notes: tx.notes,
      dateLabel: tx.dateLabel,
    });
    boot.recentExpenses = filtered.slice(0, 80);
  }
  return boot;
}

function readCatalogCached_(ss, expenseSheet, forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    const cached = getChunkedCache_(cache, CACHE_KEY_CATALOG);
    if (cached) return cached;
  }

  const catalogSheet = ss.getSheetByName(SHEET_CATALOG);
  const catalogItems = [];
  const catalogCategories = [];
  const catalogStorePlatforms = [
    "Pinduoduo",
    "Shopee",
    "Lazada",
    "Local Grocery",
    "TikTok Shop",
  ];

  if (catalogSheet) {
    const lastCatRow = catalogSheet.getLastRow();
    if (lastCatRow >= 2) {
      const catValues = catalogSheet.getRange(2, 1, lastCatRow - 1, 7).getValues();
      for (let i = 0; i < catValues.length; i++) {
        const row = catValues[i];
        const name = String(row[0] || "").trim();
        if (!name) continue;
        const cat = normalizeCategory_(row[1]);
        const platform = normalizeStorePlatform_(row[4]);
        if (cat) catalogCategories.push(cat);
        if (platform) catalogStorePlatforms.push(platform);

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

  let types = ["Expense", "Income"];
  let statuses = ["Completed", "Pending"];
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

  const data = {
    catalogItems: catalogItems,
    catalogCategories: catalogCategories,
    catalogStorePlatforms: catalogStorePlatforms,
    types: types,
    statuses: statuses,
  };
  putChunkedCache_(cache, CACHE_KEY_CATALOG, data, CACHE_TTL_CATALOG);
  return data;
}

function buildBootstrapFromData_(existingRows, catalogData, customCategories, fmt, todayStr, configuredSources) {
  const categorySet = new Set(customCategories || []);
  for (let i = 0; i < (catalogData.catalogCategories || []).length; i++) {
    categorySet.add(catalogData.catalogCategories[i]);
  }
  const storeCountMap = {};
  const touchStore = (raw, increment) => {
    const normalized = normalizeStorePlatform_(raw);
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (storeCountMap[key]) {
      storeCountMap[key].count += increment;
    } else {
      storeCountMap[key] = { name: normalized, count: increment };
    }
  };
  for (let i = 0; i < (catalogData.catalogStorePlatforms || []).length; i++) {
    touchStore(catalogData.catalogStorePlatforms[i], 0);
  }

  const accountSet = new Set();
  const sourcesList = Array.isArray(configuredSources) ? configuredSources : [];
  for (let i = 0; i < sourcesList.length; i++) {
    const srcName = String((sourcesList[i] && sourcesList[i].name) || "").trim();
    if (srcName) accountSet.add(srcName);
  }

  for (let i = 0; i < existingRows.length; i++) {
    const r = existingRows[i];
    const cat = normalizeCategory_(r[3]);
    if (cat) categorySet.add(cat);
    touchStore(r[4], 1);
  }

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
    const store = normalizeStorePlatform_(r[4]);
    const status = normalizeStatus_(r[6]);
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

  const accounts = Array.from(accountSet);
  const sortedStores = buildSortedStorePlatforms_(storeCountMap);
  return {
    today: todayStr,
    catalog: catalogData.catalogItems || [],
    recentExpenses: recentExpenses,
    accounts: accounts,
    sources: accounts,
    categories: Array.from(categorySet),
    storePlatforms: sortedStores.list,
    storePlatformCounts: sortedStores.counts,
    sellers: sortedStores.list,
    types: catalogData.types || ["Expense", "Income"],
    statuses: catalogData.statuses || ["Completed", "Pending"],
  };
}

function getHideAmountsPreference_() {
  return getUserPrefs_().hideAmounts;
}

function getDarkModePreference_() {
  return getUserPrefs_().darkMode;
}

function getInitialAppData(forceRefresh) {
  const cache = CacheService.getScriptCache();
  const tz = getTimeZone_();
  const fmt = createBatchDateFormatter_(tz);
  const now = new Date();
  const todayIso = fmt.formatRowDate(now).iso;
  const userPrefs = getUserPrefs_();

  processDueRecurringExpenses_();

  if (!forceRefresh) {
    const cachedHome = getChunkedCache_(cache, CACHE_KEY_HOME);
    const cachedBootstrap = getChunkedCache_(cache, CACHE_KEY_BOOTSTRAP);
    if (cachedHome && cachedBootstrap) {
      cachedHome.hideAmounts = userPrefs.hideAmounts;
      cachedHome.darkMode = userPrefs.darkMode;
      cachedBootstrap.today = todayIso;
      return { home: cachedHome, bootstrap: cachedBootstrap };
    }
  }

  const ss = getWorkbook_();
  const sheet = readExpenseSheet_();
  ensureActivityTimestampColumn_(sheet);
  ensureDeadlineColumn_(sheet);
  ensureSummaryFormulas_(sheet);

  const lastRow = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
  const allValues = sheet.getRange(5, 1, lastRow - 4, 13).getValues();
  const summaryVals = allValues[0] || [];
  const toggleRow = allValues[1] || [];
  const dataRows = allValues.slice(FIRST_DATA_ROW - 5);

  const transactions = parseTransactionsFromRows_(dataRows, FIRST_DATA_ROW, fmt);
  const includeSavings = Boolean(toggleRow[10]);
  const scriptPrefs = getScriptPrefs_();

  const home = {
    monthLabel: fmt.formatMonthYear(now),
    todayIso: todayIso,
    hideAmounts: userPrefs.hideAmounts,
    darkMode: userPrefs.darkMode,
    kpis: {
      availableCash: 0,
      savings: 0,
      expected: 0,
      unpaid: 0,
      projectedMonthEnd: 0,
      includeSavings: includeSavings,
    },
    balances: [],
    sources: readSources_(),
    transactions: transactions,
    categoryStyles: scriptPrefs.categoryStyles,
    budgets: readBudgets_(),
    recurringRules: readRecurringRules_(),
  };
  recomputeHomeMetrics_(home);
  if (Math.abs((Number(summaryVals[0]) || 0) - home.kpis.availableCash) > 0.005) {
    sheet.getRange("A5").setValue(home.kpis.availableCash);
  }

  const catalogData = readCatalogCached_(ss, sheet, Boolean(forceRefresh));
  const bootstrap = buildBootstrapFromData_(
    dataRows,
    catalogData,
    scriptPrefs.customCategories,
    fmt,
    todayIso,
    home.sources,
  );

  putChunkedCache_(cache, CACHE_KEY_HOME, home, CACHE_TTL_HOME);
  putChunkedCache_(cache, CACHE_KEY_BOOTSTRAP, bootstrap, CACHE_TTL_BOOTSTRAP);

  return { home: home, bootstrap: bootstrap };
}

function getHomeDashboardData(forceRefresh) {
  const cache = CacheService.getScriptCache();
  processDueRecurringExpenses_();
  if (!forceRefresh) {
    const cached = getChunkedCache_(cache, CACHE_KEY_HOME);
    if (cached) {
      const userPrefs = getUserPrefs_();
      cached.hideAmounts = userPrefs.hideAmounts;
      cached.darkMode = userPrefs.darkMode;
      return cached;
    }
  }
  return getInitialAppData(Boolean(forceRefresh)).home;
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

    let projectedMonthEnd = undefined;
    patchHomeAndBootstrapCaches_(
      (home) => {
        home.kpis = home.kpis || {};
        home.kpis.includeSavings = flag;
        recomputeHomeMetrics_(home);
        projectedMonthEnd = home.kpis.projectedMonthEnd;
        return home;
      },
      null,
    );

    const out = { includeSavings: flag };
    if (typeof projectedMonthEnd === "number") {
      out.projectedMonthEnd = projectedMonthEnd;
    }
    return out;
  } finally {
    lock.releaseLock();
  }
}

function setHideAmounts(hideAmounts) {
  const flag = Boolean(hideAmounts);
  PropertiesService.getUserProperties().setProperty(PROP_HIDE_AMOUNTS, flag ? "1" : "0");
  return {
    hideAmounts: flag,
  };
}

function setDarkMode(darkMode) {
  const flag = Boolean(darkMode);
  PropertiesService.getUserProperties().setProperty(PROP_DARK_MODE, flag ? "1" : "0");
  return {
    darkMode: flag,
  };
}

function extractJsonObject_(rawText) {
  const trimmed = String(rawText || "").trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  try {
    return JSON.parse(unfenced);
  } catch (_) {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1));
    }
    throw new Error("Could not parse scanner response as JSON.");
  }
}

function sanitizeOcrAmount_(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(Math.abs(value) * 100) / 100;
  }
  const cleaned = String(value || "").replace(/[^0-9.,-]/g, "").trim();
  if (!cleaned) return 0;
  const normalized = cleaned.indexOf(",") !== -1 && cleaned.indexOf(".") !== -1
    ? cleaned.replace(/,/g, "")
    : cleaned.replace(/,/g, "");
  const num = parseFloat(normalized);
  if (!Number.isFinite(num)) return 0;
  return Math.round(Math.abs(num) * 100) / 100;
}

function sanitizeOcrDate_(value, fallback) {
  const s = String(value || "").trim();
  if (!s) return fallback || "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const match = s.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (match) {
    return match[1] + "-" + String(match[2]).padStart(2, "0") + "-" + String(match[3]).padStart(2, "0");
  }
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) {
    return Utilities.formatDate(new Date(parsed), getTimeZone_(), "yyyy-MM-dd");
  }
  return fallback || "";
}

function sanitizeOcrTime_(value) {
  const s = String(value || "").trim();
  if (!s) return "";
  const match12 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (match12) {
    let h = Number(match12[1]) % 12;
    if (match12[3].toUpperCase() === "PM") h += 12;
    return String(h).padStart(2, "0") + ":" + match12[2];
  }
  const match24 = s.match(/^(\d{1,2}):(\d{2})/);
  if (match24) {
    const h = Number(match24[1]);
    const m = Number(match24[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
    }
  }
  return "";
}

function matchAllowedOption_(value, options, allowUnmatched) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  if (!Array.isArray(options) || options.length === 0) return trimmed;
  const key = trimmed.toLowerCase();
  const exact = options.find((opt) => String(opt || "").trim().toLowerCase() === key);
  if (exact) return String(exact).trim();
  const partial = options.find((opt) => {
    const ok = String(opt || "").trim().toLowerCase();
    return ok && (ok.includes(key) || key.includes(ok));
  });
  if (partial) return String(partial).trim();
  return allowUnmatched ? trimmed : "";
}

/**
 * Parses any uploaded transaction, receipt, bill, order, transfer, or income
 * screenshot using Gemini Vision API. Reads GEMINI_API_KEY from Script Properties.
 */
function parseExpenseImage(base64Data, mimeType, context) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set in Apps Script Script Properties.");
  }
  if (!base64Data) {
    throw new Error("No image data provided.");
  }

  const accounts = (context && Array.isArray(context.accounts))
    ? context.accounts.map((a) => String(a || "").trim()).filter(Boolean)
    : [];
  const rawCategories = (context && Array.isArray(context.categories)) ? context.categories : [];
  const categoriesByType = (context && context.categoriesByType && typeof context.categoriesByType === "object")
    ? context.categoriesByType
    : null;
  const rawStorePlatforms = (context && Array.isArray(context.storePlatforms)) ? context.storePlatforms : [];
  const storePlatforms = [];
  const seenStores = new Set();
  for (let i = 0; i < rawStorePlatforms.length && storePlatforms.length < 30; i++) {
    const norm = normalizeStorePlatform_(rawStorePlatforms[i]);
    const key = norm.toLowerCase();
    if (norm && !seenStores.has(key)) {
      seenStores.add(key);
      storePlatforms.push(norm);
    }
  }
  const allowedTypes = (context && Array.isArray(context.types) && context.types.length)
    ? context.types
    : ["Expense", "Income"];
  const allowedStatuses = (context && Array.isArray(context.statuses) && context.statuses.length)
    ? context.statuses
    : ["Completed", "Pending"];
  const today = (context && context.today)
    ? context.today
    : Utilities.formatDate(new Date(), getTimeZone_(), "yyyy-MM-dd");

  const categoryGuidance = categoriesByType
    ? JSON.stringify(categoriesByType)
    : JSON.stringify(rawCategories);

  const promptText = [
    "Extract fields from this PHP finance screenshot (receipt, transfer, bill, e-commerce order, loan/BNPL, or income). Never invent data: use 0 for missing amount and \"\" for missing strings.",
    '- "amount": positive grand total / amount paid or due (ignore balances/subtotals). If foreign currency, use PHP total if shown, else numeric amount and note currency in "notes".',
    '- "date": YYYY-MM-DD (fallback "' + today + '").',
    '- "time": 24h HH:mm or "".',
    '- "deadline": YYYY-MM-DD due date only for unpaid bills/BNPL/loans, else "".',
    '- "description": short English title (translate non-English).',
    '- "account": MUST match one configured wallet in ' + JSON.stringify(accounts) + ' or "". Never put SPayLater/SLoan here.',
    '- "type": one of ' + JSON.stringify(allowedTypes) + '. "Income" for received money/salary/refund/cashback/interest, else "Expense".',
    '- "category": best match from ' + categoryGuidance + ' ("Loan / BNPL" for SPayLater/SLoan/PayLater bills), else "".',
    '- "storePlatform": merchant/store/platform (e.g. Shopee SPayLater, Shopee SLoan, Meralco, Move It, DALI). Prefer ' + JSON.stringify(storePlatforms) + '; otherwise clean Title Case (not ALL-CAPS unless acronym).',
    '- "status": one of ' + JSON.stringify(allowedStatuses) + '. "Pending" for unpaid bills/statements/BNPL due/processing, else "Completed".',
    '- "notes": compact " | " details (ref #, fee, foreign currency, key items in English).',
  ].join("\n");

  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";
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
      responseSchema: {
        type: "OBJECT",
        properties: {
          amount: { type: "NUMBER" },
          date: { type: "STRING" },
          time: { type: "STRING" },
          deadline: { type: "STRING" },
          description: { type: "STRING" },
          account: { type: "STRING" },
          category: { type: "STRING" },
          storePlatform: { type: "STRING" },
          type: { type: "STRING" },
          status: { type: "STRING" },
          notes: { type: "STRING" },
        },
        required: [
          "amount",
          "date",
          "time",
          "deadline",
          "description",
          "account",
          "category",
          "storePlatform",
          "type",
          "status",
          "notes",
        ],
      },
      temperature: 0.1,
      maxOutputTokens: 320,
      mediaResolution: "MEDIA_RESOLUTION_MEDIUM",
      thinkingConfig: {
        thinkingLevel: "MINIMAL",
      },
    },
  };

  const { code, body } = fetchGeminiWithRetry_(url, payload, apiKey);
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

  const parsed = extractJsonObject_(rawText);
  const type = matchAllowedOption_(parsed.type, allowedTypes, false) || "Expense";
  const status = matchAllowedOption_(parsed.status, allowedStatuses, false) || "Completed";
  const allowedCategoriesForType = (categoriesByType && Array.isArray(categoriesByType[type]))
    ? categoriesByType[type]
    : rawCategories;
  const normalizedCat = normalizeCategory_(parsed.category);
  const category = matchAllowedOption_(normalizedCat, allowedCategoriesForType, false)
    || matchAllowedOption_(parsed.category, allowedCategoriesForType, false)
    || (allowedCategoriesForType.length === 1 ? allowedCategoriesForType[0] : "");

  return {
    amount: sanitizeOcrAmount_(parsed.amount),
    date: sanitizeOcrDate_(parsed.date, today),
    time: sanitizeOcrTime_(parsed.time),
    deadline: sanitizeOcrDate_(parsed.deadline, ""),
    description: String(parsed.description || "").trim(),
    account: matchAllowedOption_(parsed.account, accounts, false),
    category: category,
    storePlatform: normalizeStorePlatform_(
      matchAllowedOption_(parsed.storePlatform, storePlatforms, true),
      storePlatforms,
    ),
    type: type,
    status: status,
    notes: String(parsed.notes || "").trim(),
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

    const now = new Date();
    const nowMs = now.getTime();
    sheet.getRange(row, 7).setValue("Completed");
    sheet.getRange(row, 12, 1, 2).setValues([[now, ""]]);

    patchHomeAndBootstrapCaches_(
      (home) => {
        const tx = (home.transactions || []).find((item) => item.row === row);
        if (tx) {
          tx.status = "Completed";
          tx.activityAt = nowMs;
          tx.deadlineIso = "";
        }
        return home;
      },
      null,
    );

    return { success: true, row: row, activityAt: nowMs };
  } finally {
    lock.releaseLock();
  }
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

  return getInitialAppData(Boolean(forceRefresh)).bootstrap;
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
  const storePlatform = normalizeStorePlatform_(payload.storePlatform ?? payload.seller ?? "");
  const entryType = String(payload.type || "Expense").trim();
  const entryStatus = normalizeStatus_(payload.status);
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

  const runningCashFormula = `=IF(A${targetRow}="", "", SUMIFS($H$9:H${targetRow}, $F$9:F${targetRow}, "Income") - SUMIFS($H$9:H${targetRow}, $F$9:F${targetRow}, "Expense"))`;
  const runningTotalFormula = `=IF(A${targetRow}="", "", I${targetRow} + $C$5)`;

  let deadlineVal = "";
  if (entryType === "Expense" && entryStatus === "Pending" && payload.deadline) {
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
  if (lastRow < FIRST_DATA_ROW) return;
  sheet.getRange("C5").setFormula(
    `=SUMIF(Sources!D5:D, "Savings", Sources!C5:C)`,
  );
  sheet.getRange("H5").setFormula(
    `=SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Income", G9:G${lastRow}, "Pending")`,
  );
  sheet.getRange("J5").setFormula(
    `=SUMIFS(H9:H${lastRow}, F9:F${lastRow}, "Expense", G9:G${lastRow}, "Pending")`,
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
    ensureSummaryFormulas_(sheet);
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

    const now = new Date();
    const nowMs = now.getTime();
    const built = buildEntryRowValues_(firstNewRow, payload, now);
    targetRange.setValues([built.rowValues]);

    let recurringRule = null;
    if (payload.isRecurring || payload.recurring) {
      recurringRule = saveRecurringRule_(payload, built) || null;
    }

    const needsSort =
      lastExistingDateVal instanceof Date &&
      built.rowValues[0] instanceof Date &&
      built.rowValues[0].getTime() < lastExistingDateVal.getTime();

    const fmt = createBatchDateFormatter_(getTimeZone_());
    if (needsSort) {
      sortExpensesByDate(sheet, firstNewRow, true);
      const sortedRows = sheet
        .getRange(FIRST_DATA_ROW, 1, firstNewRow - FIRST_DATA_ROW + 1, 13)
        .getValues();
      const reindexedTransactions = parseTransactionsFromRows_(sortedRows, FIRST_DATA_ROW, fmt);
      const actualTx =
        reindexedTransactions.find(
          (tx) =>
            tx.activityAt === nowMs &&
            tx.description === (built.description || "(Untitled)") &&
            Math.abs((Number(tx.amount) || 0) - built.amount) < 0.005,
        ) || null;
      const actualRow = actualTx ? actualTx.row : firstNewRow;

      patchHomeAndBootstrapCaches_(
        (home) => {
          home.transactions = reindexedTransactions;
          if (recurringRule) {
            home.recurringRules = home.recurringRules || [];
            home.recurringRules.push(recurringRule);
          }
          return home;
        },
        (boot) => prependRecentExpense_(boot, actualTx),
      );

      return {
        success: true,
        row: actualRow,
        description: built.description,
        amount: built.amount,
        transaction: actualTx,
        reindexedTransactions: reindexedTransactions,
        recurringRule: recurringRule,
      };
    }

    const tx = buildTransactionFromRow_(firstNewRow, built.rowValues, fmt);
    patchHomeAndBootstrapCaches_(
      (home) => {
        if (tx) {
          home.transactions = home.transactions || [];
          home.transactions.push(tx);
          sortTransactionsList_(home.transactions);
        }
        if (recurringRule) {
          home.recurringRules = home.recurringRules || [];
          home.recurringRules.push(recurringRule);
        }
        return home;
      },
      (boot) => prependRecentExpense_(boot, tx),
    );

    return {
      success: true,
      row: firstNewRow,
      description: built.description,
      amount: built.amount,
      transaction: tx,
      recurringRule: recurringRule,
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
    ensureActivityTimestampColumn_(sheet);
    ensureDeadlineColumn_(sheet);
    const previousRow = sheet.getRange(row, 1, 1, 13).getValues()[0];
    const previousStatus = String(previousRow[6] || "");
    const previousActivityAt = previousRow[11];
    const nextStatus = normalizeStatus_(payload.status);
    const statusChanged = previousStatus !== nextStatus;
    const activityAt = statusChanged ? new Date() : previousActivityAt;
    const activityAtMs = parseSheetTimestamp_(activityAt);
    const built = buildEntryRowValues_(row, payload, activityAt);
    sheet.getRange(row, 1, 1, 13).setValues([built.rowValues]);

    let recurringRules = undefined;
    const shouldSyncRecurring =
      payload.recurringChanged === true ||
      Boolean(payload.isRecurring || payload.recurring);
    if (shouldSyncRecurring) {
      syncRecurringRuleOnUpdate_(payload, built, previousRow);
      recurringRules = readRecurringRules_();
    }

    const prevDate = previousRow[0] instanceof Date ? previousRow[0].getTime() : null;
    const nextDate = built.rowValues[0] instanceof Date ? built.rowValues[0].getTime() : null;
    const fmt = createBatchDateFormatter_(getTimeZone_());

    if (prevDate !== nextDate) {
      const lastPop = findLastPopulatedRow_(sheet);
      sortExpensesByDate(sheet, lastPop, true);
      const sortedRows = sheet
        .getRange(FIRST_DATA_ROW, 1, Math.max(1, lastPop - FIRST_DATA_ROW + 1), 13)
        .getValues();
      const reindexedTransactions = parseTransactionsFromRows_(sortedRows, FIRST_DATA_ROW, fmt);
      const actualTx =
        reindexedTransactions.find(
          (tx) =>
            tx.activityAt === activityAtMs &&
            tx.description === (built.description || "(Untitled)") &&
            Math.abs((Number(tx.amount) || 0) - built.amount) < 0.005,
        ) || null;
      const actualRow = actualTx ? actualTx.row : row;

      patchHomeAndBootstrapCaches_(
        (home) => {
          home.transactions = reindexedTransactions;
          if (recurringRules !== undefined) home.recurringRules = recurringRules;
          return home;
        },
        (boot) => prependRecentExpense_(boot, actualTx),
      );

      return {
        success: true,
        row: actualRow,
        description: built.description,
        amount: built.amount,
        transaction: actualTx,
        reindexedTransactions: reindexedTransactions,
        recurringRules: recurringRules,
      };
    }

    const tx = buildTransactionFromRow_(row, built.rowValues, fmt);
    patchHomeAndBootstrapCaches_(
      (home) => {
        if (tx) {
          const list = home.transactions || [];
          const idx = list.findIndex((item) => item.row === row);
          if (idx >= 0) {
            list[idx] = tx;
          } else {
            list.push(tx);
          }
          sortTransactionsList_(list);
        }
        if (recurringRules !== undefined) home.recurringRules = recurringRules;
        return home;
      },
      (boot) => prependRecentExpense_(boot, tx),
    );

    return {
      success: true,
      row: row,
      description: built.description,
      amount: built.amount,
      transaction: tx,
      recurringRules: recurringRules,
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
      sheet.getRange(row, 11, 1, 3).clearContent();
    } else {
      sheet.deleteRow(row);
      const newLast = lastPopulatedRow - 1;
      if (newLast >= row) {
        const count = newLast - row + 1;
        const formulas = [];
        for (let r = row; r <= newLast; r++) {
          formulas.push([
            `=IF(A${r}="", "", SUMIFS($H$9:H${r}, $F$9:F${r}, "Income") - SUMIFS($H$9:H${r}, $F$9:F${r}, "Expense"))`,
            `=IF(A${r}="", "", I${r} + $C$5)`,
          ]);
        }
        sheet.getRange(row, 9, count, 2).setFormulas(formulas);
      }
      ensureSummaryFormulas_(sheet);
    }

    patchHomeAndBootstrapCaches_(
      (home) => {
        const nextList = [];
        const list = home.transactions || [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (item.row === row) continue;
          if (item.row > row) {
            item.row = item.row - 1;
          }
          nextList.push(item);
        }
        home.transactions = nextList;
        return home;
      },
      null,
    );
    return { success: true, row: row };
  } finally {
    lock.releaseLock();
  }
}

function sortExpensesByDate(existingSheet, lastPopulatedRow, skipInvalidate) {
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
  if (!skipInvalidate) {
    invalidateDataCaches_(false);
  }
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
    if (value <= 0) return 0;
    if (value > 1e11) return Math.round(value);
    if (value > 1e9) return Math.round(value * 1000);
    return Math.round((value - 25569) * 86400000);
  }
  if (value == null || value === "") return 0;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

function transactionBalanceDelta_(tx) {
  const status = normalizeStatus_(tx.status);
  if (status !== "Completed") return 0;
  const type = String(tx.type || "Expense").trim();
  if (type !== "Expense" && type !== "Income") return 0;
  const amount = Math.abs(Number(tx.amount) || 0);
  return type === "Expense" ? -amount : amount;
}

function computeSourcesWithBalances_(sources, transactions) {
  const allTransactions = transactions || [];
  const byAccount = new Map();
  for (let i = 0; i < allTransactions.length; i++) {
    const tx = allTransactions[i];
    const key = tx.account || "";
    const bucket = byAccount.get(key);
    if (bucket) {
      bucket.push(tx);
    } else {
      byAccount.set(key, [tx]);
    }
  }
  return sources.map((src) => {
    const baseBalance =
      typeof src.baseBalance === "number" ? src.baseBalance : (Number(src.currentBalance) || 0);
    const matching = byAccount.get(src.name) || [];
    const balanceAsOf = parseSheetTimestamp_(src.balanceAsOf);
    const isReconciled = balanceAsOf > 0;
    let adjustment = 0;
    for (let i = 0; i < matching.length; i++) {
      const tx = matching[i];
      if (isReconciled && !(tx.activityAt > balanceAsOf)) continue;
      adjustment += transactionBalanceDelta_(tx);
    }
    return {
      id: src.id,
      name: src.name,
      baseBalance: baseBalance,
      currentBalance: baseBalance + adjustment,
      type: src.type,
      updatedAt: src.updatedAt,
      balanceAsOf: balanceAsOf,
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
  let loggedTx = null;
  let reindexedTransactions = null;
  const logDiff = payload && payload.logDiff;
  const logAmount = logDiff ? Math.abs(Number(logDiff.amount) || 0) : 0;
  if (logDiff && logAmount >= 0.005) {
    const entryType = logDiff.type === "Expense" ? "Expense" : "Income";
    const reason = String(logDiff.reason || (entryType === "Income" ? "Interest" : "Adjustment")).trim();
    const expSheet = readExpenseSheet_();
    ensureActivityTimestampColumn_(expSheet);
    ensureDeadlineColumn_(expSheet);
    ensureSummaryFormulas_(expSheet);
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
        status: "Completed",
        amount: logAmount,
        notes: "Logged while reconciling " + name + " balance",
      },
      entryTime,
    );
    targetRange.setValues([built.rowValues]);

    const fmt = createBatchDateFormatter_(tz);
    const lastExistingDateVal =
      lastPopulatedRow >= FIRST_DATA_ROW ? lastInfo.lastDate : null;
    if (
      lastExistingDateVal instanceof Date &&
      built.rowValues[0] instanceof Date &&
      built.rowValues[0].getTime() < lastExistingDateVal.getTime()
    ) {
      sortExpensesByDate(expSheet, firstNewRow, true);
      const sortedRows = expSheet
        .getRange(FIRST_DATA_ROW, 1, firstNewRow - FIRST_DATA_ROW + 1, 13)
        .getValues();
      reindexedTransactions = parseTransactionsFromRows_(sortedRows, FIRST_DATA_ROW, fmt);
      loggedTx =
        reindexedTransactions.find(
          (tx) => tx.activityAt === entryTime.getTime() && tx.description === built.description,
        ) || null;
    } else {
      loggedTx = buildTransactionFromRow_(firstNewRow, built.rowValues, fmt);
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

  const savedSourceOut = {
    id: id,
    name: name,
    baseBalance: currentBalance,
    currentBalance: currentBalance,
    type: type,
    updatedAt: nowStr,
    balanceAsOf: balanceAsOf.getTime(),
  };

  patchHomeAndBootstrapCaches_(
    (home) => {
      const list = home.sources || [];
      const idx = list.findIndex((s) => s.id === id);
      if (idx >= 0) {
        list[idx] = savedSourceOut;
      } else {
        list.push(savedSourceOut);
      }
      home.sources = list;
      if (reindexedTransactions) {
        home.transactions = reindexedTransactions;
      } else if (loggedTx) {
        home.transactions = home.transactions || [];
        home.transactions.push(loggedTx);
        sortTransactionsList_(home.transactions);
      }
      return home;
    },
    (boot) => {
      if (name && !boot.accounts.some((a) => String(a || "").toLowerCase() === name.toLowerCase())) {
        boot.accounts.push(name);
      }
      if (match && match.name && match.name !== name) {
        boot.accounts = boot.accounts.filter((a) => a !== match.name);
        if (!boot.accounts.some((a) => String(a || "").toLowerCase() === name.toLowerCase())) {
          boot.accounts.push(name);
        }
      }
      boot.sources = boot.accounts.slice();
      if (loggedTx) prependRecentExpense_(boot, loggedTx);
      return boot;
    },
  );

  return {
    ok: true,
    source: savedSourceOut,
    loggedTx: loggedTx,
    reindexedTransactions: reindexedTransactions,
  };
  } finally {
    lock.releaseLock();
  }
}

function deleteSource(idOrName) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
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
    patchHomeAndBootstrapCaches_(
      (home) => {
        home.sources = (home.sources || []).filter((s) => s.id !== match.id);
        return home;
      },
      (boot) => {
        boot.accounts = (boot.accounts || []).filter(
          (a) => String(a || "").trim().toLowerCase() !== match.name.toLowerCase(),
        );
        boot.sources = boot.accounts.slice();
        return boot;
      },
    );
    return { ok: true, id: match.id, name: match.name };
  } finally {
    lock.releaseLock();
  }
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
  if (isNaN(startDate.getTime())) return null;

  const tz = getTimeZone_();
  const startMonthKey = Utilities.formatDate(startDate, tz, "yyyy-MM");
  const billingDay = startDate.getDate();
  const sheet = getRecurringSheet_(true);
  const targetRow = Math.max(sheet.getLastRow() + 1, RECURRING_FIRST_ROW);
  const id = "rec-" + Date.now().toString(36);
  const description = built ? built.description : String(payload.description || "").trim();
  const account = String(payload.account || payload.source || "").trim();
  const category = normalizeCategory_(payload.category);
  const storePlatform = normalizeStorePlatform_(payload.storePlatform || payload.seller || "");
  const type = String(payload.type || "Expense");
  const amount = built ? built.amount : Number(payload.amount) || 0;
  const notes = String(payload.notes || "").trim();
  const repeatUntil = String(payload.recurringUntil || "").trim();

  sheet.getRange(targetRow, 1, 1, 13).setValues([[
    id,
    description,
    account,
    category,
    storePlatform,
    type,
    amount,
    Number(payload.quantity) || 1,
    notes,
    billingDay,
    repeatUntil,
    startMonthKey,
    true,
  ]]);

  try {
    CacheService.getScriptCache().remove("recurring_checked_" + Utilities.formatDate(new Date(), tz, "yyyy-MM"));
  } catch (_) {}

  return {
    id: id,
    description: description,
    account: account,
    category: category,
    storePlatform: storePlatform,
    type: type,
    amount: amount,
    billingDay: billingDay,
    repeatUntil: repeatUntil,
    lastGeneratedMonth: startMonthKey,
    notes: notes,
  };
}

function syncRecurringRuleOnUpdate_(payload, built, previousRow) {
  const wantsRecurring = Boolean(payload.isRecurring || payload.recurring);
  const recSheet = getRecurringSheet_(wantsRecurring);
  if (!recSheet || recSheet.getLastRow() < RECURRING_FIRST_ROW) {
    if (wantsRecurring) saveRecurringRule_(payload, built);
    return;
  }

  const prevDesc = String(previousRow && previousRow[1] || "").trim().toLowerCase();
  const prevCat = normalizeCategory_(previousRow && previousRow[3] || "").toLowerCase();
  const nextDesc = String(built ? built.description : (payload.description || "")).trim().toLowerCase();
  const nextCat = normalizeCategory_(payload.category).toLowerCase();

  const lastRow = recSheet.getLastRow();
  const rows = recSheet
    .getRange(RECURRING_FIRST_ROW, 1, lastRow - RECURRING_FIRST_ROW + 1, 13)
    .getValues();

  let matchRow = -1;
  for (let i = 0; i < rows.length; i++) {
    const rDesc = String(rows[i][1] || "").trim().toLowerCase();
    const rCat = normalizeCategory_(rows[i][3] || "").toLowerCase();
    if ((prevDesc && rDesc === prevDesc && rCat === prevCat) || (nextDesc && rDesc === nextDesc && rCat === nextCat)) {
      matchRow = RECURRING_FIRST_ROW + i;
      break;
    }
  }

  const tz = getTimeZone_();
  if (wantsRecurring) {
    if (matchRow >= RECURRING_FIRST_ROW) {
      const startDate = built && built.rowValues && built.rowValues[0] instanceof Date
        ? built.rowValues[0]
        : new Date(String(payload.date || "") + "T00:00:00");
      const billingDay = isNaN(startDate.getTime())
        ? Math.min(31, Math.max(1, Number(recSheet.getRange(matchRow, 10).getValue()) || 1))
        : startDate.getDate();
      recSheet.getRange(matchRow, 2, 1, 10).setValues([[
        built ? built.description : String(payload.description || "").trim(),
        String(payload.account || payload.source || "").trim(),
        normalizeCategory_(payload.category),
        normalizeStorePlatform_(payload.storePlatform || payload.seller || ""),
        String(payload.type || "Expense"),
        built ? built.amount : Number(payload.amount) || 0,
        Number(payload.quantity) || 1,
        String(payload.notes || "").trim(),
        billingDay,
        String(payload.recurringUntil || "").trim(),
      ]]);
      recSheet.getRange(matchRow, 13).setValue(true);
    } else {
      saveRecurringRule_(payload, built);
    }
  } else if (matchRow >= RECURRING_FIRST_ROW) {
    recSheet.getRange(matchRow, 13).setValue(false);
  }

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
      if (!lastGen) continue;

      let untilDate = null;
      if (untilRaw) {
        untilDate = new Date(untilRaw + "T23:59:59");
        if (isNaN(untilDate.getTime())) continue;
      }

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
        if (untilDate && candidate > untilDate) break;

        const iso = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
        toInsert.push({
          date: iso,
          description: String(r[1] || "").trim(),
          account: String(r[2] || "").trim(),
          category: String(r[3] || "").trim(),
          storePlatform: normalizeStorePlatform_(r[4]),
          type: String(r[5] || "Expense"),
          status: "Pending",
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
      ensureSummaryFormulas_(expSheet);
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

function readRecurringRules_() {
  const recSheet = getRecurringSheet_(false);
  if (!recSheet || recSheet.getLastRow() < RECURRING_FIRST_ROW) {
    return [];
  }
  const tz = getTimeZone_();
  const lastRow = recSheet.getLastRow();
  const rows = recSheet
    .getRange(RECURRING_FIRST_ROW, 1, lastRow - RECURRING_FIRST_ROW + 1, 13)
    .getValues();

  const rules = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const active = r[12] === true || String(r[12]).toUpperCase() === "TRUE";
    if (!active) continue;

    const amount = Number(r[6]) || 0;
    const description = String(r[1] || "").trim();
    if (!description || amount <= 0) continue;

    const untilRaw = r[10] instanceof Date
      ? Utilities.formatDate(r[10], tz, "yyyy-MM-dd")
      : String(r[10] || "").trim();
    const lastGenRaw = r[11] instanceof Date
      ? Utilities.formatDate(r[11], tz, "yyyy-MM")
      : String(r[11] || "").trim();

    rules.push({
      id: String(r[0] || "rec-" + i).trim(),
      description: description,
      account: String(r[2] || "").trim(),
      category: normalizeCategory_(r[3]),
      storePlatform: normalizeStorePlatform_(r[4]),
      type: String(r[5] || "Expense").trim(),
      amount: amount,
      billingDay: Math.min(31, Math.max(1, Number(r[9]) || 1)),
      repeatUntil: untilRaw,
      lastGeneratedMonth: lastGenRaw,
      notes: String(r[8] || "").trim(),
    });
  }
  return rules;
}

function fetchGeminiWithRetry_(url, payload, apiKey) {
  const retryable = { 429: true, 500: true, 502: true, 503: true, 504: true };
  const maxAttempts = 3;
  let lastCode = 0;
  let lastBody = "";
  const headers = apiKey ? { "x-goog-api-key": apiKey } : {};

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: headers,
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
    Utilities.sleep(400 * attempt);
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

function getCategoryStyles_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(PROP_CATEGORY_STYLES);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveCategoryStyles_(map) {
  const cleaned = {};
  if (map && typeof map === "object") {
    Object.keys(map).forEach((k) => {
      const key = String(k || "").trim().toLowerCase();
      const entry = map[k];
      if (!key || !entry || typeof entry !== "object") return;
      const icon = String(entry.icon || "").trim();
      const color = String(entry.color || "").trim();
      const rawBucket = String(entry.bucket || "").trim().toLowerCase();
      const bucket = rawBucket === "needs" || rawBucket === "wants" ? rawBucket : "";
      if (icon || color || bucket) {
        cleaned[key] = { icon: icon, color: color };
        if (bucket) cleaned[key].bucket = bucket;
      }
    });
  }
  PropertiesService.getScriptProperties().setProperty(
    PROP_CATEGORY_STYLES,
    JSON.stringify(cleaned),
  );
  return cleaned;
}

function setCategoryStyle(name, icon, color, bucket) {
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Category name is required.");
  const key = trimmed.toLowerCase();
  const styles = getCategoryStyles_();
  const nextEntry = {
    icon: String(icon || "").trim(),
    color: String(color || "").trim(),
  };
  const rawBucket = String(bucket || "").trim().toLowerCase();
  if (rawBucket === "needs" || rawBucket === "wants") {
    nextEntry.bucket = rawBucket;
  } else if (styles[key] && styles[key].bucket) {
    nextEntry.bucket = styles[key].bucket;
  }
  styles[key] = nextEntry;
  const saved = saveCategoryStyles_(styles);
  patchHomeAndBootstrapCaches_(
    (home) => {
      home.categoryStyles = saved;
      return home;
    },
    null,
  );
  return { ok: true, name: trimmed, categoryStyles: saved };
}

function addCategory(name, icon, color, bucket) {
  const trimmed = String(name || "").trim();
  if (!trimmed) throw new Error("Category name is required.");
  const prefs = getScriptPrefs_();
  const list = prefs.customCategories;
  let savedCategories = list;
  if (!list.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    list.push(trimmed);
    savedCategories = saveCustomCategories_(list);
  }
  let savedStyles = prefs.categoryStyles;
  const rawBucket = String(bucket || "").trim().toLowerCase();
  if (icon || color || rawBucket === "needs" || rawBucket === "wants") {
    const styles = { ...savedStyles };
    const nextEntry = {
      icon: String(icon || "").trim(),
      color: String(color || "").trim(),
    };
    if (rawBucket === "needs" || rawBucket === "wants") {
      nextEntry.bucket = rawBucket;
    }
    styles[trimmed.toLowerCase()] = nextEntry;
    savedStyles = saveCategoryStyles_(styles);
  }
  patchHomeAndBootstrapCaches_(
    (home) => {
      home.categoryStyles = savedStyles;
      return home;
    },
    (boot) => {
      if (!boot.categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
        boot.categories.push(trimmed);
      }
      return boot;
    },
  );
  return {
    ok: true,
    name: trimmed,
    categories: savedCategories,
    categoryStyles: savedStyles,
  };
}

function renameCategory(oldName, newName, icon, color, bucket) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const from = String(oldName || "").trim();
    const to = String(newName || "").trim();
    if (!from || !to) throw new Error("Both old and new category names are required.");
    const fromKey = from.toLowerCase();
    const toKey = to.toLowerCase();

    let updatedCount = 0;
    const prefs = getScriptPrefs_();
    if (fromKey !== toKey) {
      const ss = getWorkbook_();
      const sheet = ss.getSheetByName(SHEET_EXPENSES);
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

      const list = prefs.customCategories.map((c) => (c.toLowerCase() === fromKey ? to : c));
      saveCustomCategories_(list);
    }

    const styles = { ...prefs.categoryStyles };
    const prevStyle = styles[fromKey];
    if (fromKey !== toKey && prevStyle) {
      delete styles[fromKey];
    }
    let savedStyles = styles;
    const rawBucket = String(bucket || "").trim().toLowerCase();
    if (icon || color || rawBucket === "needs" || rawBucket === "wants") {
      const nextEntry = {
        icon: String(icon || "").trim(),
        color: String(color || "").trim(),
      };
      if (rawBucket === "needs" || rawBucket === "wants") {
        nextEntry.bucket = rawBucket;
      } else if (prevStyle && prevStyle.bucket) {
        nextEntry.bucket = prevStyle.bucket;
      }
      styles[toKey] = nextEntry;
      savedStyles = saveCategoryStyles_(styles);
    } else if (fromKey !== toKey && prevStyle) {
      styles[toKey] = prevStyle;
      savedStyles = saveCategoryStyles_(styles);
    }

    patchHomeAndBootstrapCaches_(
      (home) => {
        if (fromKey !== toKey) {
          (home.transactions || []).forEach((tx) => {
            if (String(tx.category || "").trim().toLowerCase() === fromKey) {
              tx.category = to;
            }
          });
        }
        home.categoryStyles = savedStyles;
        return home;
      },
      (boot) => {
        if (fromKey !== toKey) {
          const nextCats = [];
          const seen = new Set();
          (boot.categories || []).forEach((c) => {
            const mapped = c.toLowerCase() === fromKey ? to : c;
            const k = mapped.toLowerCase();
            if (!seen.has(k)) {
              seen.add(k);
              nextCats.push(mapped);
            }
          });
          if (!seen.has(toKey)) nextCats.push(to);
          boot.categories = nextCats;
          (boot.recentExpenses || []).forEach((r) => {
            if (String(r.category || "").trim().toLowerCase() === fromKey) {
              r.category = to;
            }
          });
        }
        return boot;
      },
    );
    return {
      ok: true,
      oldName: from,
      newName: to,
      updatedCount: updatedCount,
      categoryStyles: savedStyles,
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteCategory(name) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const target = String(name || "").trim();
    if (!target) throw new Error("Category name is required.");
    const targetKey = target.toLowerCase();

    const ss = getWorkbook_();
    const sheet = ss.getSheetByName(SHEET_EXPENSES);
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

    const prefs = getScriptPrefs_();
    const list = prefs.customCategories.filter((c) => c.toLowerCase() !== targetKey);
    saveCustomCategories_(list);
    const styles = { ...prefs.categoryStyles };
    let savedStyles = styles;
    if (styles[targetKey]) {
      delete styles[targetKey];
      savedStyles = saveCategoryStyles_(styles);
    }
    patchHomeAndBootstrapCaches_(
      (home) => {
        (home.transactions || []).forEach((tx) => {
          if (String(tx.category || "").trim().toLowerCase() === targetKey) {
            tx.category = "Uncategorized";
          }
        });
        home.categoryStyles = savedStyles;
        return home;
      },
      (boot) => {
        boot.categories = (boot.categories || []).filter((c) => c.toLowerCase() !== targetKey);
        (boot.recentExpenses || []).forEach((r) => {
          if (String(r.category || "").trim().toLowerCase() === targetKey) {
            r.category = "Uncategorized";
          }
        });
        return boot;
      },
    );
    return {
      ok: true,
      deleted: target,
      reassignedTo: "Uncategorized",
      updatedCount: updatedCount,
      categoryStyles: savedStyles,
    };
  } finally {
    lock.releaseLock();
  }
}

function readBudgets_() {
  const sheet = getWorkbook_().getSheetByName(SHEET_BUDGETS);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const budgets = [];
  for (let i = 0; i < rows.length; i++) {
    const rawCat = String(rows[i][0] || "").trim();
    if (!rawCat) continue;
    const isReserved = rawCat === "__TOTAL__" || rawCat === "__NEEDS__" || rawCat === "__WANTS__";
    const category = isReserved ? rawCat : normalizeCategory_(rawCat);
    const rawLimit = rows[i][1];
    const limit =
      typeof rawLimit === "number"
        ? rawLimit
        : Number(String(rawLimit || "0").replace(/[^0-9.-]/g, "")) || 0;
    const rawMonth = rows[i][2];
    let month = "";
    if (rawMonth instanceof Date && !isNaN(rawMonth.getTime())) {
      month = Utilities.formatDate(rawMonth, getTimeZone_(), "yyyy-MM");
    } else {
      month = String(rawMonth || "").trim().slice(0, 7);
    }
    const notes = String(rows[i][3] || "").trim();
    if (limit > 0) {
      budgets.push({
        category: category,
        limit: limit,
        month: month,
        notes: notes,
      });
    }
  }
  return budgets;
}

function ensureBudgetsSheet_() {
  const ss = getWorkbook_();
  let sheet = ss.getSheetByName(SHEET_BUDGETS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_BUDGETS);
    sheet.getRange(1, 1, 1, 4).setValues([["Category", "Monthly Limit", "Month", "Notes"]]);
    sheet.setFrozenRows(1);
    sheet.getRange(2, 2, 50, 1).setNumberFormat("#,##0.00");
  }
  return sheet;
}

function saveBudgets(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error("Another save is still finishing. Wait 2 seconds and try again.");
  }

  try {
    const body = payload || {};
    const monthScope = String(body.month || "").trim().slice(0, 7);
    const totalLimit = Math.max(0, Number(body.totalLimit) || 0);
    const needsLimit = Math.max(0, Number(body.needsLimit) || 0);
    const wantsLimit = Math.max(0, Number(body.wantsLimit) || 0);
    const categoryLimits =
      body.categoryLimits && typeof body.categoryLimits === "object" ? body.categoryLimits : {};

    const existing = readBudgets_().filter((b) => String(b.month || "") !== monthScope);
    const nextRows = existing.map((b) => [b.category, b.limit, b.month || "", b.notes || ""]);

    if (totalLimit > 0) {
      nextRows.push(["__TOTAL__", totalLimit, monthScope, ""]);
    }
    if (needsLimit > 0) {
      nextRows.push(["__NEEDS__", needsLimit, monthScope, ""]);
    }
    if (wantsLimit > 0) {
      nextRows.push(["__WANTS__", wantsLimit, monthScope, ""]);
    }
    Object.keys(categoryLimits).forEach((cat) => {
      const trimmed = String(cat || "").trim();
      const val = Math.max(0, Number(categoryLimits[cat]) || 0);
      if (trimmed && val > 0) {
        nextRows.push([trimmed, val, monthScope, ""]);
      }
    });

    const sheet = ensureBudgetsSheet_();
    const maxClear = Math.max(sheet.getLastRow(), 2);
    if (maxClear >= 2) {
      sheet.getRange(2, 1, maxClear - 1, 4).clearContent();
    }
    if (nextRows.length > 0) {
      sheet.getRange(2, 1, nextRows.length, 4).setValues(nextRows);
    }

    let savedStyles = null;
    if (body.styleUpdates && typeof body.styleUpdates === "object") {
      const styles = getCategoryStyles_();
      const updateKeys = Object.keys(body.styleUpdates);
      if (updateKeys.length > 0) {
        updateKeys.forEach((rawKey) => {
          const key = String(rawKey || "").trim().toLowerCase();
          const entry = body.styleUpdates[rawKey];
          if (!key || !entry || typeof entry !== "object") return;
          const prev = styles[key] || { icon: "", color: "" };
          const nextEntry = {
            icon: entry.icon !== undefined ? String(entry.icon || "").trim() : prev.icon,
            color: entry.color !== undefined ? String(entry.color || "").trim() : prev.color,
          };
          const rawBucket = entry.bucket !== undefined
            ? String(entry.bucket || "").trim().toLowerCase()
            : String(prev.bucket || "").trim().toLowerCase();
          if (rawBucket === "needs" || rawBucket === "wants") {
            nextEntry.bucket = rawBucket;
          }
          styles[key] = nextEntry;
        });
        savedStyles = saveCategoryStyles_(styles);
      }
    }

    const nextBudgets = nextRows.map((row) => ({
      category: row[0],
      limit: row[1],
      month: row[2],
      notes: row[3],
    }));

    patchHomeAndBootstrapCaches_(
      (home) => {
        home.budgets = nextBudgets;
        if (savedStyles) home.categoryStyles = savedStyles;
        return home;
      },
      null,
    );

    const out = {
      ok: true,
      budgets: nextBudgets,
    };
    if (savedStyles) {
      out.categoryStyles = savedStyles;
    }
    return out;
  } finally {
    lock.releaseLock();
  }
}
