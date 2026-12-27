---
name: audit-ui
description: Perform a read-only UI/UX audit for `finance-tracker` by running the deterministic gates (`check:ui`, `typecheck`, Playwright `test:ui`) first, then reviewing manual-only UX principles, reuse-first & proactive componentization, and `docs/UI_QUIRKS.md` compliance. Do NOT edit source files during an audit; pair findings with `fix-ui` to apply changes.
---

# Audit UI (`finance-tracker`)

Run the deterministic UI verification suite first, then perform a focused **read-only** review of the manual UX & visual-harmony items that static/browser checks cannot judge.

## Scope & Sources of Truth

Read these files first:
1. `docs/DESIGN_SYSTEM.md` — deterministic rules + manual UX principles.
2. `docs/UI_QUIRKS.md` — living registry of niche preferences (`Q-01`+) and intentional exceptions.
3. `src/components/ui/` & `src/components/finance/` — shared primitives and views.

## Workflow

1. **Run all deterministic gates first** (from repo root):
   ```powershell
   npm run verify
   ```
   - `check:css` — Light/Dark token parity, `#root { isolation: isolate; }`, Tailwind v4 `@theme` locks, 4px line-heights.
   - `eslint src` — Base UI primitives, semantic tokens, zero shadows, 4px grid, typography hierarchy, no primitive overrides, `<CardHeaderLink>`.
   - `tsc --noEmit` — strict TypeScript check.
   - `playwright test` — symmetry, 4px computed padding, baseline alignment, live type scale & `tabular-nums`, WCAG AA contrast/a11y, `UI_QUIRKS.md` regressions, and Light/Dark visual snapshots.
   Record every failure verbatim.

2. **Review manual-only UX & architecture judgment** (skip anything already verified cleanly by `npm run verify`):
   - **Reuse-First & Proactive Componentization**: flag any inline JSX that duplicates an existing primitive/domain component (`SegmentedBar`, `MonthSwitcher`, `ConfirmDialog`, `TransactionRow`, `BudgetCategoryRow`, etc.) AND any new UI pattern likely to be reused in the future that should be extracted into `src/components/ui/` or `src/components/finance/`.
   - **Bar, Color & Hierarchy Consistency**: uniform gapped `rounded-sm` bars (`Q-12`), single unified healthy color + single-signal red alerts (`Q-13`), concise non-parenthetical copy.
   - **Navigation & Editing Surfaces**: full-page `<PageHeader>` editors over cramped modals (`Q-15`), no 1-item `...` overflow menus (`Q-14`), active preset states & flush alignment (`Q-16`).
   - **UX & Cognitive Load**: glanceable copy, progressive disclosure, single clear primary action, no accidental-loss controls (`Q-06`), no redundant cards (`Q-11`), intentional horizontal width.
   - **Test Coverage**: confirm every new view is covered by `tests/ui/a11y.spec.ts`, `tests/ui/geometry.spec.ts`, and `tests/ui/typography.spec.ts`.
   - **Promotion opportunity**: if a new mechanical drift or quirk was spotted, run `.agents/skills/learn/SKILL.md` to promote it into ESLint, Playwright, shared components, or `docs/UI_QUIRKS.md`.

3. **Report concisely** with exact file paths, line numbers, severity (`Critical`, `Moderate`, `Polish`), and concrete fixes, then offer to run `fix-ui`.
