---
name: audit-ui
description: Perform a comprehensive, read-only UI consistency and design-system audit for `finance-tracker` against `AGENTS.md`, `src/index.css` tokens, Base UI (`@base-ui/react`) native adherence, grid/layout rhythm, typography, spacing, padding, gaps, light/dark parity, and UX principles. Use this whenever the user asks to audit, review, inspect, check, or polish the UI, verify design system compliance, spot spacing/typography inconsistencies, or prepare before applying UI fixes—even if they don't name this skill explicitly. Do NOT edit source files during an audit; pair findings with `fix-ui` to apply changes.
---

# Audit UI (`finance-tracker`)

Run a thorough, **read-only** audit of `finance-tracker` UI code against the repository's design system and `AGENTS.md` principles. Do not edit code in this skill—report concrete, prioritized findings so `fix-ui` can apply them cleanly.

## Scope & Sources of Truth

Read these files first before judging any component:

1. `docs/DESIGN_SYSTEM.md` — single source of truth for design tokens, Base UI rules, componentization/reusability, card header consistency, UX principles, and the UI conformance gate.
2. `AGENTS.md` — workflow and doc pointers.
3. `src/index.css` — color tokens (light + `.dark`), radius scale, `#root { isolation: isolate; }`, `Inter` font setup, and utility classes.
4. `src/components/ui/` — canonical Base UI wrappers and their single default sizes/spacing.
5. `src/components/finance/` — shared domain components and views.
6. `scripts/check-ui.mjs` — automated rules already enforced.

## Workflow

1. **Run automated checks first** (from repo root):
   ```powershell
   npm run check:ui
   npm run typecheck
   ```
   Record every reported error or warning verbatim with file and line info.

2. **Scan all UI & feature files** (`src/App.tsx`, `src/index.css`, `src/components/ui/*.tsx`, `src/components/finance/*.tsx`) across every category in the Audit Checklist below.

3. **Flag real inconsistencies only** — skip theoretical nitpicks. Every finding must include:
   - Exact file path and line number(s)
   - Category and severity (`Critical`, `Moderate`, or `Polish`)
   - What rule or visual rhythm it breaks (and why it matters to polish/usability)
   - Concrete recommended fix (referencing existing shared primitives or tokens)

4. **Output the report** using the exact Report Structure below, and end by offering to run `fix-ui` on the prioritized findings.

## Audit Checklist

Do not maintain a duplicate rule list here. Derive every check directly from:
1. **`docs/DESIGN_SYSTEM.md`** — read it in full and audit every UI/feature file against all sections (tokens, Base UI primitives, componentization/reusability, card headers, grid/layout rhythm, typography, spacing/radii, light/dark parity, UX principles, and the UI conformance gate).
2. **`scripts/check-ui.mjs`** — automated rules already enforced.

## Report Structure

Always present findings in this exact scannable format:

```markdown
# UI Audit Report — `finance-tracker`

## Summary
- **Automated checks:** `check:ui` (pass/fail) · `typecheck` (pass/fail)
- **Findings:** X Critical · Y Moderate · Z Polish
- **Overall readiness:** Short 1-line verdict

## Findings

### Critical (breaks design system, accessibility, or `check:ui`)
- **[Category]** `file.tsx:L12-L18` — Short issue summary.
  - **Rule:** Which `AGENTS.md` / design-system rule it violates.
  - **Fix:** Exact change using existing token/primitive.

### Moderate (visible inconsistency in grid, spacing, typography, or dark mode)
- ...

### Polish (small visual refinements)
- ...

## Passing Checks
- Short bullet list of areas already clean (so the user knows what was verified).

## Next Step
Offer to run `fix-ui` on all findings, or only Critical + Moderate.
```

Keep wording crisp, scannable, and direct—no walls of text.
