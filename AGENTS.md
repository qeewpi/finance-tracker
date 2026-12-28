# Project Agent Instructions & Memory

## Feature Proposals & Review
- **Read conventions first**: Inspect `docs/DESIGN_SYSTEM.md`, `docs/UI_QUIRKS.md`, and `docs/MAKING_CHANGES.md` before proposing or editing UI/code.
- **Always propose before implementing**: Present a clear proposal for any new feature or change and wait for user approval before editing code or deploying.
- **Visual UI proposals (1:1 + 4 variations)**: Preview UI changes with a **1:1 interactive HTML preview** in a 390px phone frame, loading **Inter** (`400;500;600;700`) and copying exact tokens, radii (`--radius-sm`..`xl`), padding, borders, colors, and Lucide SVG icons from `src/index.css` and every rendered component (`src/components/ui/`, `src/components/finance/`) — **never hand-write CSS from memory**. Populate with `tests/ui/fixtures.ts` (`MOCK_HOME_DATA`) and cross-check the baseline against an unclipped Playwright screenshot of the real screen before sending. When proposing a new UI surface, layout, or visual redesign, provide **at least 4 distinct variations** with interactive sample data and a Light/Dark toggle so the user can compare options.
- **Unclipped app screenshots**: When capturing full-page screenshots of the real app (via Playwright), resize the viewport height to the document's full `scrollHeight` first so sticky headers and floating bottom docks never overlap or clip content.
- **Respect scope boundaries**: Treat external apps or workflows mentioned by the user as use-case context unless they explicitly ask to couple or integrate them.
- **Reuse first & componentize proactively**: Before writing new UI, inspect `src/components/ui/` and `src/components/finance/` to reuse existing components. Proactively extract any new UI pattern that may be reused in the future, and refactor existing call sites to share it.

## Communication & Documentation Style
- **ADHD-friendly & straightforward**: Keep docs, guides, and explanations short, scannable, and easy to follow.
- Use numbered steps, checklists (`- [ ]`), bold keywords for click paths, and copy-pasteable commands. Avoid walls of text or buried action items.
- **Always provide a concise overview of changes made** after completing any code, config, or file edit.

## Reference Docs (Read Before Acting)
- **Design System & UX Principles**: Read `docs/DESIGN_SYSTEM.md` before any UI change (deterministic Tailwind v4 lock-ins, 4px grid, 6-step typography scale, ESLint rules, Playwright checks, and manual UX principles).
- **UI Quirks & Decisions**: Read `docs/UI_QUIRKS.md` before UI refactors so niche preferences (`Q-01`+) never regress. Whenever the user corrects behavior or shares a reusable preference, run the `.agents/skills/learn/SKILL.md` workflow to promote it into the deterministic pipeline (CSS/ESLint/Playwright/components/docs/skills).
- **Making Changes & Deploying**: Follow `docs/MAKING_CHANGES.md` for the full verification + `clasp` build/bump/commit/push/deploy checklist.

## Git & Commits
- Always use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).

## Deployment
- **Deploy immediately after UI/code changes** so the user can preview on the live Web App without having to ask.
- Follow the deployment checklist in `docs/MAKING_CHANGES.md` as the single source of truth.
