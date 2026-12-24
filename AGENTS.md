# Project Agent Instructions & Memory

## Feature Proposals & Review
- **Always propose before implementing**: Present a clear proposal for any new feature or change and wait for user approval before editing code or deploying.
- **Visual UI proposals**: Preview UI changes with a **1:1 HTML preview** using the exact tokens, borders, colors, and markup from the app (`src/index.css` and existing components) rather than simplified/abbreviated mockups or text/ASCII mockups — unless the user says otherwise. Include interactive sample data (and light/dark toggle) when needed so the user can inspect the full screen with no placeholders.

## Communication & Documentation Style
- **ADHD-friendly & straightforward**: Keep docs, guides, and explanations short, scannable, and easy to follow.
- Use numbered steps, checklists (`- [ ]`), bold keywords for click paths, and copy-pasteable commands. Avoid walls of text or buried action items.
- **Always provide a concise overview of changes made** after completing any code, config, or file edit.

## Reference Docs (Read Before Acting)
- **Design System & UX Principles**: Read `docs/DESIGN_SYSTEM.md` before any UI change (Base UI first, semantic tokens, flat aesthetic, componentization rules, UX principles, and the mandatory UI conformance gate).
- **Making Changes & Deploying**: Follow `docs/MAKING_CHANGES.md` for the full `clasp` build/bump/commit/push/deploy checklist.

## Git & Commits
- Always use **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).

## Deployment
- **Deploy immediately after UI/code changes** so the user can preview on the live Web App without having to ask.
- Follow the deployment checklist in `docs/MAKING_CHANGES.md` as the single source of truth.
