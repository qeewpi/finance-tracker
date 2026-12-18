import fs from "node:fs";
import path from "node:path";

const FINANCE_DIR = path.resolve("src/components/finance");
const UI_DIR = path.resolve("src/components/ui");

const RULES = [
  {
    name: "Disallowed Button size prop (only default and icon are allowed)",
    pattern: /<Button\b[^>]*\bsize=["'](sm|lg)["']/g,
  },
  {
    name: "Disallowed arbitrary button/input height override (h-12)",
    pattern: /<(Button|Input|SelectTrigger)\b[^>]*\bh-12\b/g,
  },
  {
    name: "Disallowed drop shadow utility (shadow-*)",
    pattern: /\bshadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner|none|\[[^\]]+\]|black\/\d+)/g,
  },
];

let hasErrors = false;

for (const dir of [FINANCE_DIR, UI_DIR]) {
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".tsx")) continue;
    const fullPath = path.join(dir, file);
    const content = fs.readFileSync(fullPath, "utf8");

    for (const rule of RULES) {
      const matches = [...content.matchAll(rule.pattern)];
      if (matches.length > 0) {
        hasErrors = true;
        console.error(`[check:ui] ${file}: ${rule.name} (${matches.length} match(es))`);
      }
    }
  }
}

if (hasErrors) {
  process.exit(1);
}

console.log("[check:ui] All UI consistency checks passed.");
