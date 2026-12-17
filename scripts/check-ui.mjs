import fs from "node:fs";
import path from "node:path";

const FINANCE_DIR = path.resolve("src/components/finance");

const RULES = [
  {
    name: "Disallowed Button size prop (only default and icon are allowed)",
    pattern: /<Button\b[^>]*\bsize=["'](sm|lg)["']/g,
  },
  {
    name: "Disallowed arbitrary button/input height override (h-12)",
    pattern: /<(Button|Input|SelectTrigger)\b[^>]*\bh-12\b/g,
  },
];

let hasErrors = false;

for (const file of fs.readdirSync(FINANCE_DIR)) {
  if (!file.endsWith(".tsx")) continue;
  const fullPath = path.join(FINANCE_DIR, file);
  const content = fs.readFileSync(fullPath, "utf8");

  for (const rule of RULES) {
    const matches = [...content.matchAll(rule.pattern)];
    if (matches.length > 0) {
      hasErrors = true;
      console.error(`[check:ui] ${file}: ${rule.name} (${matches.length} match(es))`);
    }
  }
}

if (hasErrors) {
  process.exit(1);
}

console.log("[check:ui] All UI consistency checks passed.");
