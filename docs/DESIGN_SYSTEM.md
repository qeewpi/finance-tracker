# Design System & UX Principles

Current UI rules for `finance-tracker` (React + Tailwind + Base UI `@base-ui/react`).

- **Source of truth**: `src/index.css` (tokens) and `src/components/ui/` (primitives).
- **Before making any UI changes**, inspect both locations first.

## Base UI (`@base-ui/react`) First

- Use `@base-ui/react` primitives for all interactive UI controls — do **not** introduce `@radix-ui/*` packages, hand-rolled interactive widgets (toasts, dropdowns, collapsibles, toggle bars), or native `<datalist>` dropdowns when Base UI provides a component.
- Exception: keep native `<input type="date">` and `<input type="time">` for date/time fields since `@base-ui/react` does not ship native date/time pickers.
- Keep `#root { isolation: isolate; }` in `src/index.css` so Base UI portals stack cleanly above sticky elements.

## Vanilla Base UI Aesthetic + Red-on-White Palette

- Preserve the red-on-white color tokens in `src/index.css` (`--primary: #e0192d`, `--background`, `--card`, `--muted`, `--border`, `--destructive`, `--ring`, `--radius: 0.5rem`).
- Style controls in Base UI's crisp flat aesthetic:
  - `1px` `border-border` (including `CardHeader` dividers on titled section cards)
  - **No drop shadows** (`shadow-*` is disallowed anywhere in the app)
  - Rectangular radii: `rounded-md` (controls/list rows), `rounded-lg` (popups/toasts/dialogs), `rounded-xl` (cards)
  - Standard Tailwind typography: `Inter`, normal tracking, `font-semibold`/`font-medium`, standard `text-xs`/`text-sm`/`text-xl`/`text-4xl` scale (no ad-hoc pixel sizes or `-0.045em` body tracking)

## Shared Primitives

Always reuse:
- Base UI wrappers in `src/components/ui/`: `Button`, `Card`, `CardHeader`, `CardHeaderLink`, `CardTitle`, `Input`, `Textarea`, `Label`, `Field`, `Badge`, `Switch`, `Checkbox`, `Select`, `Autocomplete`, `Dialog`, `Collapsible`, `ToggleGroup`, `Separator`, `Toast`, `Skeleton`
- Domain helpers in `src/components/finance/`

If a repeated UI pattern has no shared component yet, add it to `src/components/ui/` or `src/components/finance/` and reuse it wherever needed.

## Strict UI Consistency

- Every UI primitive in `src/components/ui/` (and any new component) must define a single canonical default size, typography, and spacing — never override height, font-size, or font-weight ad hoc in feature components.
- All action buttons must use `<Button>` with `size="default"` (only `default` and `icon` sizes are permitted).
- All form controls, headings, and new component types must be defined in `src/components/ui/` (or `src/components/finance/` for domain helpers) and reused uniformly across every view.
- Run `npm run check:ui` alongside `npm run typecheck` before building.

## Componentization Best Practices

- **Rule of two for semantic UI**: The second time a visual role appears (e.g., primary metric amount, section label, empty state), extract it into `src/components/finance/` or `src/components/ui/`.
- **Reuse & extend composite components**: Never hand-roll a second copy of a composite section (e.g., transaction lists, filter strips, pagination). Always extract a single shared component and **extend it via props/slots** (such as custom header accents, close buttons, or optional switches) so every view shares the exact same filters, empty states, and pagination automatically.
- **Consistent card headers**: Keep `<CardTitle>` flush left across every card (no ad-hoc decorative accent bars beside titles) so heading alignment and sizing stay uniform across views.
- **Icon buttons vs. inline card header drill-down links**:
  - Use `<Button variant="ghost" | "outline" size="icon">` (`40×40` hoverable button) **only** for standalone icon-only actions that are not paired inline as a phrase suffix—for example, Back (`ArrowLeft`), Search (`Search`), More (`MoreHorizontal`), Settings (`Settings`), Dismiss/Clear (`X`), Delete (`Trash2`), and standalone Pagination arrows (`ChevronLeft`/`ChevronRight`).
  - Use `<CardHeaderLink>` for card header drill-downs paired with right-aligned contextual metadata (`3 accounts >`, `December >`, `109 entries >`), where the label and `ChevronRight` read as a single phrase. **Never** keep the label in a static `<span>` outside a `<Button size="icon">`—doing so adds excessive dead space (`12px` button padding + `gap-2`), highlights a detached square box around a small chevron, and misaligns the label relative to static card header counts (such as `6 entries`). `<CardHeaderLink>` keeps label and chevron unified (`gap-1`), aligns flush-right with static counts, preserves a comfortable invisible hit target (`-my-2 py-2 -mr-1.5 px-1.5`), and uses a subtle unified hover state (`hover:text-foreground` + chevron nudge) instead of a square button box.
- **Name by purpose, not appearance**: Prefer `<MetricAmount>` over `<BigBoldText>` so design changes propagate cleanly everywhere that role is used.
- **Restrict overrides**: Components own their size, weight, and spacing; feature views only pass layout positioning (`mt-0.5`, `block`) or semantic color when needed.
- **Automate over reminding**: Put hard rules in `scripts/check-ui.mjs`, keep the conformance gate high-signal, and run `audit-ui` periodically to catch new drift and promote it into shared components.

## UX & Cognitive Load Principles

- **Glanceable over verbose**: Prefer concise, plain-language labels and familiar UI cues (sign, color, position) over explanatory sentences or domain jargon. A user should understand what a screen does at a glance.
- **Progressive disclosure**: Show only what is needed for the default path; reveal secondary options, edge cases, or extra inputs only when the user's input or intent makes them relevant.
- **Clear action hierarchy**: Give each screen or flow one unmistakable primary action positioned close to the content it acts on. Avoid redundant or competing controls that perform overlapping actions.
- **Prevent accidental loss**: Exclude high-risk, low-value controls (like form reset/clear) when safe navigation already discards changes. Separate destructive actions visually and spatially from primary actions, de-emphasize them, and require confirmation before executing.
- **Intentional horizontal width**: Standalone controls inside full-width containers should fill the available horizontal width evenly (for balance and larger tap targets). Only shrink a control to fit its content when that sizing is intentional (e.g., inline badges, chips paired with other controls, or horizontally scrolling rows).
- **Row-wise baseline alignment**: In multi-line list items and summary rows, pair corresponding left and right elements on shared horizontal rows (`flex items-baseline justify-between gap-3` for text/amount pairs) instead of placing them in separate vertically centered columns. That way, taller elements like badges on one side never shift the opposing title or amount out of alignment.

## Mandatory UI Conformance Gate

Verify before every commit/deploy touching UI:

- [ ] **Tokens only**: All colors use semantic CSS tokens from `src/index.css` (works in both light and dark mode; no hardcoded hex/palette classes).
- [ ] **Flat aesthetic**: `1px` `border-border`, zero `shadow-*`, standard radii (`rounded-md`/`rounded-lg`/`rounded-xl`), standard Tailwind type scale.
- [ ] **Base UI primitives**: All interactive controls use `@base-ui/react` wrappers in `src/components/ui/`; `<Button>` uses only `size="default"` or `size="icon"`.
- [ ] **No ad-hoc overrides**: Do not override primitive height, font-size, or font-weight in feature views.
- [ ] **UX principles met**: Glanceable labels, progressive disclosure, clear action hierarchy, intentional full horizontal width, row-wise baseline alignment.
- [ ] **Automated check green**: `npm run check:ui`, `npm run typecheck`, and `npm run build` all pass with zero errors.
