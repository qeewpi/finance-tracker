# Design System & UX Principles

Current UI rules for `finance-tracker` (React + Tailwind v4 + Base UI `@base-ui/react`).

- **Sources of truth**:
  - `src/index.css` — semantic tokens, Tailwind v4 compiler lock-ins, 6-step type scale
  - `src/components/ui/` — canonical Base UI primitives
  - `docs/UI_QUIRKS.md` — living registry of niche UX decisions & regression guards
- **Before making any UI changes**, inspect `src/index.css`, `src/components/ui/`, and `docs/UI_QUIRKS.md`.

---

## Deterministic Enforcement (Automated First)

Most design-system rules are enforced automatically across 3 deterministic layers:

1. **Tailwind v4 Compiler Lock-In (`src/index.css`)**:
   - `--color-*: initial;` removes default Tailwind palette colors (only semantic tokens compile).
   - `--shadow-*: initial;` removes all drop shadows (flat aesthetic).
   - `--text-*: initial;` locks typography to the canonical 6-step scale with 4px-aligned line-heights.
2. **Static Gate (`npm run check:ui` — runs automatically on `prebuild`)**:
   - `scripts/check-ui.mjs`: verifies `:root` / `.dark` token parity, `#root { isolation: isolate; }`, `@theme` lock-ins, and 4px line-heights.
   - `eslint src` (`eslint-rules/design-system.mjs`): enforces Base UI primitives, semantic tokens only, zero shadows, 4px spacing grid, typography hierarchy, no ad-hoc primitive overrides, `<Button>` sizes (`default` | `icon`), and `<CardHeaderLink>`.
3. **Playwright Visual, Geometry & Quirk Gate (`npm run test:ui`)**:
   - Runs headless Chromium against the real app (with mocked `window.google.script.run`) in **Light + Dark** across **mobile (`390×844`) + desktop (`1280×800`)**.
   - Asserts zero horizontal overflow, zero computed shadows, flush-left card titles, flush-right `<CardHeaderLink>` alignment, 4px symmetric card padding, canonical `40px` control heights, row-wise baseline alignment, live 6-step typography scale & `tabular-nums`, WCAG AA contrast/a11y (`@axe-core/playwright`), `UI_QUIRKS.md` behavioral regressions, and Light/Dark visual snapshots.

Run the full deterministic suite with:
```powershell
npm run verify
```

---

## 4px Spacing Grid & Layout Rhythm

- **Grid rule (Q-10)**: All padding, margins, and gaps use Tailwind's **4px integer scale** (`0, 1=4px, 2=8px, 3=12px, 4=16px, 6=24px, 8=32px`). Only `0.5` (`2px`) is allowed for tight optical micro-nudges (`gap-0.5`, `mt-0.5`, `p-0.5`); `1.5`, `2.5`, `3.5` and arbitrary spacing are banned by ESLint.
- **Canonical rhythm**:
  - Page & card padding: `p-4` (`16px`)
  - Card stack / section gap: `gap-4` (`16px`)
  - Inside cards & form fields: `gap-3` (`12px`) or `gap-2` (`8px`)
  - Tight icon + label pairs: `gap-1` (`4px`) or `gap-2` (`8px`)
- **Flat Base UI aesthetic**: `1px` `border-border`, zero drop shadows, standard radii (`rounded-sm` bars/chips, `rounded-md` controls/rows, `rounded-lg` dialogs/popups/toasts, `rounded-xl` cards).

---

## 6-Step Typography Scale & Hierarchy

Only these 6 sizes and 3 weights (`400`, `500`, `600`) exist in the system (every line-height is a multiple of `4px`):

| Role | Utility | Size / Line-Height | Weight | Owner Component |
|---|---|---|---|---|
| **Hero Balance** | `text-4xl` | `36px / 40px` | `600` | `<MetricAmount size="hero">` |
| **Amount Input** | `text-3xl` | `30px / 36px` | `600` | `<CurrencyInput>` |
| **Metric Figure** | `text-2xl` | `24px / 28px` | `600` | `<MetricAmount>` |
| **Screen / Dialog Title** | `text-base` | `16px / 24px` | `600` | `<PageHeader>`, `<DialogTitle>` |
| **Card Title & Body** | `text-sm` | `14px / 20px` | `600` (title) / `500`–`400` | `<CardTitle>`, controls, rows |
| **Caption & Meta** | `text-xs` | `12px / 16px` | `500`–`600` | Labels, dates, subtitles, `<Badge>` |

- Feature views must use the owner components above — never raw `<h1>`–`<h3>` or ad-hoc `text-2xl`/`text-3xl`/`text-4xl`.
- All currency figures (`₱`) must use `tabular-nums`.

---

## Shared Primitives & Componentization

- **Reuse existing components first**: Before writing inline JSX, inspect `src/components/ui/` (`Button`, `Card`, `CardHeader`, `CardHeaderLink`, `CardTitle`, `Input`, `Textarea`, `Label`, `Field`, `Badge`, `Switch`, `Checkbox`, `Select`, `Autocomplete`, `Dialog`, `Collapsible`, `ToggleGroup`, `Separator`, `Toast`, `Skeleton`) and `src/components/finance/` (`PageHeader`, `MetricAmount`, `CurrencyInput`, `SegmentedBar`, `SegmentedBarLegend`, `MonthSwitcher`, `ConfirmDialog`, `BreakdownStatItem`, `SourceRow`, `TransactionRow`, `BudgetCategoryRow`, `TransactionFilterStrip`, `TransactionPagination`). Never rebuild an existing primitive or domain pattern inline.
- **Proactive componentization**: Whenever building a UI pattern that may be reused in the future (even on its first use — e.g. progress/breakdown bars, month switchers, confirmation dialogs, interactive list rows, filter strips), extract it into `src/components/ui/` or `src/components/finance/` and name it by **purpose** (`<SegmentedBar>`, `<ConfirmDialog>`, `<BudgetCategoryRow>`), not appearance. When extracting, refactor all existing call sites to reuse it.
- **Canonical composite patterns**:
  - **Summary metric/progress cards**: `<CardHeader>` + `<CardHeaderLink>`, left-aligned `<MetricAmount>` + companion meta, `h-3.5` gapped `rounded-sm` segmented bar (`data-slot="segmented-bar"`), and clickable/static dot legend (`Q-12`).
  - **2-line interactive list rows**: Line 1 `text-sm` (`font-medium` title + `font-semibold tabular-nums` primary figure, optional `font-normal text-muted-foreground` secondary `/ cap`), Line 2 `text-xs` meta (`mt-0.5`), optional slim `h-1` gapped `rounded-sm` bar (`mt-2`, `Q-05`, `Q-12`).
  - **Full-page editors vs. dialogs**: Use full-page `<PageHeader>` (`Back` | `Title` | direct action + `✓` Save) + `<Card>` sections for multi-item/multi-step editing (`Q-14`, `Q-15`). Use `<Dialog>` for short 1–2 field prompts, confirmations, or 2+ item option menus. Never hide a single action inside a `...` overflow menu.
- **Extend via props/slots**: Never duplicate composite sections; extend a shared component via props.
- **No ad-hoc overrides**: Primitives own their height, font-size, font-weight, and internal spacing. Feature views pass layout positioning (`w-full`, `flex-1`, `truncate`, `mt-*`) or semantic color only.
- **Icon buttons vs. card header links (Q-04)**: Use `<Button size="icon">` only for standalone icon-only actions; use `<CardHeaderLink>` for right-aligned card header drill-downs.

---

## UX & Cognitive Load Principles (Manual Judgment)

These cannot be linted mechanically — verify them thoughtfully on every new screen or UX change:

- **Glanceable over verbose**: Prefer concise, plain-language labels (`Every month` / `December`, not `Default (all months)` / `Dec only`) and familiar UI cues (sign, color, position) over explanatory sentences or parenthetical copy.
- **Color restraint & single-signal alerts (Q-13)**: Use one unified color for healthy/normal progress and reserve `--destructive` strictly for breached/error states. Apply alert color to one focal element per row — never stack two red text lines together.
- **Clean lists without hairline noise (Q-15)**: Prefer `gap-1` vertical spacing between rows inside cards rather than stacking hairline dividers between every item unless explicitly grouped.
- **Interactive state & flush alignment (Q-16)**: Highlight active quick-select preset chips when they match the input value, and never let unbordered `ghost` buttons drift inward from flush-left edges due to invisible horizontal padding.
- **Progressive disclosure**: Show only what is needed for the default path; reveal secondary inputs or edge cases only when relevant.
- **Clear action hierarchy**: Give each screen one unmistakable primary action positioned close to its content. Avoid competing controls with overlapping actions.
- **Prevent accidental loss (Q-06)**: Exclude high-risk, low-value controls (like form reset/clear) when safe navigation already discards changes. Separate destructive actions visually/spatially and confirm before executing.
- **Intentional horizontal width**: Standalone controls inside full-width containers should fill available width evenly; shrink-to-fit only when intentional (badges, paired chips, horizontal scroll strips).

---

## Mandatory UI Conformance Gate

Before every commit/deploy touching UI:

- [ ] **Deterministic checks green**: `npm run check:ui`, `npm run typecheck`, `npm run test:ui`, and `npm run build` all pass.
- [ ] **New views wired into Playwright**: Every new screen/sub-view is added to `tests/ui/a11y.spec.ts`, `tests/ui/geometry.spec.ts`, and `tests/ui/typography.spec.ts`.
- [ ] **Quirks respected**: Checked `docs/UI_QUIRKS.md` (and added a new `Q-XX` entry + test if a new quirk/preference was introduced).
- [ ] **Manual UX principles met**: Glanceable copy, color restraint, progressive disclosure, clear primary action, no accidental-loss controls, intentional horizontal width.
