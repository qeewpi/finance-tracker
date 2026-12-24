---
name: fix-ui
description: Apply targeted, minimal UI consistency and design-system fixes in `finance-tracker` based on findings from `audit-ui` (or after running a quick audit first). Enforces `AGENTS.md` rules, `src/index.css` semantic tokens, Base UI (`@base-ui/react`) native primitives, uniform grid/typography/spacing/gaps, light/dark parity, and full verification (`check:ui`, `typecheck`, `build`). Use whenever the user asks to fix UI inconsistencies, polish/clean up the UI, resolve audit findings, enforce design system compliance, or normalize spacing/typography/Base UI usage—even if they don't name this skill explicitly.
---

# Fix UI (`finance-tracker`)

Apply clean, minimal, verified UI fixes in `finance-tracker` while preserving existing behavior and design identity.

## Workflow

1. **Gather findings first**
   - If the user already ran `audit-ui` in this conversation, work directly from that prioritized list.
   - If not, read and follow `audit-ui` (`.agents/skills/audit-ui/SKILL.md`) first to produce concrete, prioritized findings before editing.

2. **Inspect tokens & shared primitives before editing**
   - Read `src/index.css` and the relevant wrappers in `src/components/ui/` and `src/components/finance/`.
   - Prefer updating or reusing a **shared primitive** when a pattern repeats across 2+ places instead of patching each view ad hoc.

3. **Respect scope & approval rules**
   - Fix **mechanical consistency issues** directly (spacing, gaps, doubled padding, shadows, ad-hoc sizing/font overrides, missing `tabular-nums`, missing `.dark` overrides, missing keyboard accessibility, native-widget replacements).
   - If a fix **visibly alters screen layout, navigation, or adds a new UX pattern**, pause and show a quick preview (per `AGENTS.md`) before changing code.

4. **Apply fixes cleanly (Critical → Moderate → Polish)**
   - Work strictly from the `audit-ui` findings and `docs/DESIGN_SYSTEM.md` (do not maintain a duplicate rule list here).
   - Keep diffs tight and scoped strictly to the findings — do not refactor unrelated logic or change `Code.gs` behavior.

5. **Verify everything** (run from repo root):
   ```powershell
   npm run check:ui
   npm run typecheck
   npm run build
   ```
   - Stop and fix any error immediately.
   - Confirm `App.html` regenerated cleanly when `src/` or `app.html` changed.
   - Bump `HTML_CACHE_VERSION` in `Code.gs` if `App.html` changed and it hasn't already been bumped for this batch.

6. **Self-check touched files**
   - Run `git status --short` and `git diff --check`.
   - Quickly re-verify the touched lines against `audit-ui` checklist rules to confirm no new inconsistencies (e.g., stray `shadow-*`, doubled padding, missing `tabular-nums`, missing `.dark` class) were introduced.

7. **Deploy (when requested or shipping live)**
   - Follow `.agents/skills/deploy-finance-tracker/SKILL.md` to commit (Conventional Commits), push to GitHub, run `clasp push --force`, and run `clasp deploy` with the fixed deployment ID.

## Output Summary

Always report a concise overview after completing fixes:

- **Fixed** (grouped by Critical / Moderate / Polish, with clickable file links and 1-line before → after notes)
- **Skipped / Deferred** (anything intentionally left for user review or a preview)
- **Verification** (`check:ui`, `typecheck`, `build` status, plus commit & deploy version if shipped)
