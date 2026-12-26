# Project Agent Instructions & Memory

## Feature Proposals & Review
- **Always propose before implementing**: Present a clear proposal for any new feature or change and wait for user approval before editing code or deploying.
- **Visual UI proposals**: Preview UI changes with a **1:1 HTML preview** using the exact tokens, borders, colors, and markup from the app (`src/index.css` and existing components) rather than simplified/abbreviated mockups or text/ASCII mockups — unless the user says otherwise. Include interactive sample data (and light/dark toggle) when needed so the user can inspect the full screen with no placeholders.

## Communication & Documentation Style
- **ADHD-friendly & straightforward**: Keep docs, guides, and explanations short, scannable, and easy to follow.
- Use numbered steps, checklists (`- [ ]`), bold keywords for click paths, and copy-pasteable commands. Avoid walls of text or buried action items.
- **Always provide a concise overview of changes made** after completing any code, config, or file edit.

## Reference Docs (Read Before Acting)
- **Design System & UX Principles**: Read `docs/DESIGN_SYSTEM.md` before any UI change (deterministic Tailwind v4 lock-ins, 4px grid, 6-step typography scale, ESLint rules, Playwright checks, and manual UX principles).
- **UI Quirks & Decisions**: Read `docs/UI_QUIRKS.md` before UI refactors so niche preferences (`Q-01`+) never regress. Whenever the user notes a new quirk or preference, log it in `docs/UI_QUIRKS.md` and automate a lint/Playwright check when possible.
- **Making Changes & Deploying**: Follow `docs/MAKING_CHANGES.md` for the full verification + `clasp` build/bump/commit/push/deploy checklist.

## Git & Commits
- Always use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).

## Deployment
- **Deploy immediately after UI/code changes** so the user can preview on the live Web App without having to ask.
- Follow the deployment checklist in `docs/MAKING_CHANGES.md` as the single source of truth.
