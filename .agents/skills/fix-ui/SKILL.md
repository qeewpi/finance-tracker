---
name: fix-ui
description: Apply targeted, minimal UI consistency and design-system fixes in `finance-tracker` based on deterministic gate failures or `audit-ui` findings, then verify with `npm run verify` and `npm run build`.
---

# Fix UI (`finance-tracker`)

Apply clean, minimal, verified UI fixes in `finance-tracker` while preserving existing behavior, design identity, and `docs/UI_QUIRKS.md`.

## Workflow

1. **Gather findings first**:
   - Run `npm run verify` (or use `audit-ui` findings from this conversation).
2. **Inspect tokens, primitives & quirks**:
   - Read `src/index.css`, `docs/UI_QUIRKS.md`, and the relevant wrappers in `src/components/ui/` or `src/components/finance/`.
   - **Reuse first**: replace ad-hoc inline UI with an existing shared component whenever one fits.
   - **Proactive extraction**: extract any UI pattern likely to be reused in the future into `src/components/ui/` or `src/components/finance/` and refactor existing call sites to share it.
3. **Respect approval rules**:
   - Fix mechanical lint/geometry/a11y/token violations directly.
   - If a fix visibly alters screen layout or navigation, pause and show a 1:1 preview (per `AGENTS.md`) before editing.
4. **Promote new quirks**:
   - If the fix addresses a new niche quirk or regression, follow `.agents/skills/learn/SKILL.md` to add a `Q-XX` row to `docs/UI_QUIRKS.md` and automate an ESLint rule or Playwright test when possible.
5. **Verify everything** (from repo root):
   ```powershell
   npm run verify
   npm run build
   ```
   - If an intentional visual change updated golden screenshots, inspect the diff and run `npm run test:ui:update`.
   - Bump `HTML_CACHE_VERSION` in `Code.gs` whenever `App.html` changes.
6. **Deploy (when requested or shipping live)**:
   - Follow `.agents/skills/deploy-finance-tracker/SKILL.md` / `docs/MAKING_CHANGES.md`.
