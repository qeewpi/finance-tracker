---
name: audit-ui
description: Perform a read-only UI/UX audit for `finance-tracker` by running the deterministic gates (`check:ui`, `typecheck`, Playwright `test:ui`) first, then reviewing manual-only UX principles, Rule-of-Two componentization, and `docs/UI_QUIRKS.md` compliance. Do NOT edit source files during an audit; pair findings with `fix-ui` to apply changes.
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
   - **Rule of Two / Componentization**: repeated UI blocks across 2+ files that should become a shared component.
   - **UX & Cognitive Load**: glanceable copy, progressive disclosure, single clear primary action, no accidental-loss controls (`Q-06`), no redundant cards (`Q-11`), intentional horizontal width.
   - **Manual Quirks**: every `Manual` row in `docs/UI_QUIRKS.md`.
   - **Promotion opportunity**: if a new mechanical drift or quirk was spotted, recommend promoting it into ESLint, Playwright, or `docs/UI_QUIRKS.md`.

3. **Report concisely** with exact file paths, line numbers, severity (`Critical`, `Moderate`, `Polish`), and concrete fixes, then offer to run `fix-ui`.
