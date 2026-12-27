---
name: learn
description: Distill user corrections, UX/design preferences, componentization gaps, and tooling/deploy lessons from the current session into generic principles and promote them up the deterministic UI & workflow pipeline (CSS/ESLint/Playwright, shared components, docs/UI_QUIRKS.md, docs/DESIGN_SYSTEM.md, docs/MAKING_CHANGES.md, AGENTS.md, and workspace skills). Use whenever the user corrects the agent, finishes a tricky setup or UI iteration, or asks to learn/capture lessons for future features.
---

# Learn & Harden Pipeline (`finance-tracker`)

Turn session-specific corrections and UX feedback into **generic, repeatable safeguards** — pushing each lesson as high up the deterministic enforcement ladder as possible instead of stopping at prose notes.

## 1. Harvest & Generalize Lessons

Review the conversation and collect every:
- **UI/UX correction** (spacing, typography, color hierarchy, bar geometry, navigation surface, copy tone, active states).
- **Componentization miss** (inline JSX that duplicated an existing component or introduced a reusable pattern that wasn't extracted).
- **Workflow / preview rule** (reading conventions first, 1:1 + 4 variations HTML previews, unclipped full-height screenshots, scope boundaries).
- **Tooling / deploy gotcha** (remote `clasp login --no-localhost`, `HTML_CACHE_VERSION` bump, fixed deployment ID, Playwright browser install, lingering dev server locks).

Rewrite every finding as a **generic principle** that prevents the whole class of issue on future features — never a narrow patch for one screen.

## 2. Route Up the Enforcement Ladder (Automate First)

For each lesson, apply the **highest deterministic layer** that fits (and update the corresponding docs/skills below it):

| Priority | Layer | Target Files | Use When |
|---|---|---|---|
| **L1** | **CSS / Compiler Lock-In** | `src/index.css`, `scripts/check-ui.mjs` | Constraint can be locked at token/compile level (token parity, radii, type scale, `#root { isolation: isolate; }`). |
| **L2** | **Static ESLint Rule** | `eslint-rules/design-system.mjs` | Code/component misuse can be caught statically (primitives, semantic colors, spacing grid, `<CardHeaderLink>`). |
| **L3** | **Playwright UI Gate** | `tests/ui/{geometry,a11y,typography,quirks,visual}.spec.ts` | Layout math, visual state, a11y, new-view coverage, or a `Q-XX` quirk can be asserted in real Chromium (Light + Dark, mobile + desktop). |
| **L4** | **Shared Components** | `src/components/ui/`, `src/components/finance/` | A UI pattern duplicated an existing component **or** may be reused in future features — extract/reuse it and refactor **all** existing call sites. |
| **L5** | **Living Docs & Memory** | `docs/UI_QUIRKS.md`, `docs/DESIGN_SYSTEM.md`, `docs/MAKING_CHANGES.md`, `AGENTS.md` | Niche decision/exception (`Q-XX`), manual UX principle, component inventory, deploy runbook, or agent process rule. |
| **L6** | **Workspace Skills** | `.agents/skills/{audit-ui,fix-ui,deploy-finance-tracker,learn}/SKILL.md` | Keep audit, fix, and deploy checklists synced with newly added rules, components, and `Q-XX` guards. |

### Routing Rules
- **Check before adding**: Read `docs/UI_QUIRKS.md`, `docs/DESIGN_SYSTEM.md`, and `AGENTS.md` first. Merge into existing entries instead of creating duplicates or walls of text.
- **Reuse-first & proactive componentization**: Always inspect `src/components/ui/` and `src/components/finance/` before building UI; extract any future-reusable pattern proactively and update all call sites.
- **Tag every automated quirk**: When adding a `Q-XX` row to `docs/UI_QUIRKS.md`, list the exact enforcement file (`Enforced By`) and tag the matching Playwright test or ESLint rule with `Q-XX`.
- **Keep docs ADHD-friendly**: Short bullets, bold keywords, checklists, and exact file paths/commands.

## 3. Verify Deterministically

Run from the repo root (`/home/antigravity/finance-tracker` or active project root):

```bash
npm run verify
```

- If any `src/` or `app.html` files changed (e.g. L4 component extraction/refactor):
  1. Run `npm run build` to regenerate `App.html`.
  2. Bump `HTML_CACHE_VERSION` in `Code.gs` by 1.
- Check cleanliness:
  ```bash
  git status --short
  git diff --check
  ```
- Never claim checks pass until `npm run verify` exits `0` after the final edit.

## 4. Report & Ship

Present a short, scannable summary grouped by layer:
- **Automated** (CSS / ESLint / Playwright guards added or updated)
- **Componentized** (shared components extracted + refactored call sites)
- **Documented** (`Q-XX` quirks, `DESIGN_SYSTEM.md`, `MAKING_CHANGES.md`, `AGENTS.md`, skills)
- **Verified** (`npm run verify` + `npm run build` results)

Then ask whether to commit/PR/merge (Conventional Commits) and deploy live via `.agents/skills/deploy-finance-tracker/SKILL.md` (preserving `-i AKfycbw3AiumgsGMrKz13wDRyWpkGUuOZBaW5DSM57MHZhqZ8XjiFat74CjrcNYmvZOe5s3c`).
