import fs from "node:fs";
import path from "node:path";

/**
 * Deterministic CSS & Token Architecture Checker (`src/index.css`).
 * Verifies:
 * 1. `#root { isolation: isolate; }` portal stacking guarantee (Q-08)
 * 2. Tailwind v4 compiler lock-ins (`--color-*: initial`, `--shadow-*: initial`, `--text-*: initial`)
 * 3. Light (`:root`) and Dark (`.dark`) CSS custom property parity
 * 4. Canonical 6-step typography scale with 4px-aligned line-heights
 */

const CSS_PATH = path.resolve("src/index.css");
const css = fs.readFileSync(CSS_PATH, "utf8");

const errors = [];

function extractBlock(source, selectorRegex) {
  const match = selectorRegex.exec(source);
  if (!match) return null;
  let depth = 0;
  let start = -1;
  for (let i = match.index; i < source.length; i++) {
    if (source[i] === "{") {
      if (depth === 0) start = i + 1;
      depth++;
    } else if (source[i] === "}") {
      depth--;
      if (depth === 0) {
        return source.slice(start, i);
      }
    }
  }
  return null;
}

function extractCustomProps(block) {
  const props = new Map();
  if (!block) return props;
  for (const match of block.matchAll(/(--[a-z0-9-*]+)\s*:\s*([^;]+);/gi)) {
    props.set(match[1].trim(), match[2].trim());
  }
  return props;
}

// 1. Portal isolation guarantee (Q-08)
if (!/#root\s*\{[^}]*isolation\s*:\s*isolate\s*;/s.test(css)) {
  errors.push("src/index.css: Missing `#root { isolation: isolate; }` (required for Base UI portals, Q-08).");
}

// 2. Tailwind v4 @theme compiler lock-ins
const themeBlock = extractBlock(css, /@theme\s*\{/);
if (!themeBlock) {
  errors.push("src/index.css: Missing `@theme { ... }` compiler lock-in block.");
} else {
  const themeProps = extractCustomProps(themeBlock);
  for (const requiredLock of ["--color-*", "--shadow-*", "--text-*"]) {
    if (themeProps.get(requiredLock) !== "initial") {
      errors.push(
        `src/index.css: Missing \`${requiredLock}: initial;\` inside \`@theme\` to lock Tailwind defaults.`,
      );
    }
  }

  // 4. Validate 6-step typography scale and 4px-aligned line-heights
  const ALLOWED_TEXT_SIZES = new Set(["xs", "sm", "base", "2xl", "3xl", "4xl"]);
  for (const [prop, value] of themeProps.entries()) {
    const lhMatch = /^--text-([a-z0-9]+)--line-height$/.exec(prop);
    if (lhMatch) {
      if (!ALLOWED_TEXT_SIZES.has(lhMatch[1])) {
        errors.push(`src/index.css: Disallowed type scale token \`${prop}\`.`);
      }
      const remMatch = /^(\d+(?:\.\d+)?)rem$/.exec(value);
      if (!remMatch || Math.round(Number(remMatch[1]) * 16) % 4 !== 0) {
        errors.push(
          `src/index.css: Line-height \`${prop}: ${value}\` must be an exact multiple of 4px (0.25rem).`,
        );
      }
      continue;
    }
    const sizeMatch = /^--text-([a-z0-9]+)$/.exec(prop);
    if (sizeMatch && !ALLOWED_TEXT_SIZES.has(sizeMatch[1])) {
      errors.push(
        `src/index.css: Disallowed type scale token \`${prop}\`. Allowed: ${[...ALLOWED_TEXT_SIZES].join(", ")}.`,
      );
    }
  }
}

// 3. Light (:root) vs Dark (.dark) custom property parity
const SHARED_ROOT_ONLY_TOKENS = new Set(["--radius"]);
const rootBlock = extractBlock(css, /:root\s*\{/);
const darkBlock = extractBlock(css, /\.dark\s*\{/);

if (!rootBlock || !darkBlock) {
  errors.push("src/index.css: Both `:root` and `.dark` token blocks are required.");
} else {
  const rootProps = extractCustomProps(rootBlock);
  const darkProps = extractCustomProps(darkBlock);

  for (const prop of rootProps.keys()) {
    if (SHARED_ROOT_ONLY_TOKENS.has(prop)) continue;
    if (!darkProps.has(prop)) {
      errors.push(`src/index.css: Token \`${prop}\` exists in \`:root\` but is missing in \`.dark\`.`);
    }
  }

  for (const prop of darkProps.keys()) {
    if (!rootProps.has(prop)) {
      errors.push(`src/index.css: Token \`${prop}\` exists in \`.dark\` but is missing in \`:root\`.`);
    }
  }
}

if (errors.length > 0) {
  for (const err of errors) {
    console.error(`[check:css] ${err}`);
  }
  process.exit(1);
}

console.log("[check:css] All CSS token parity, lock-in, and type-scale checks passed.");
