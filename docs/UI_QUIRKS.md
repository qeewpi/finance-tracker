# UI Quirks & Decisions Registry

Living memory of niche UX decisions, edge-case fixes, and intentional exceptions in `finance-tracker`.
Read this before refactoring UI components so past fixes never regress.

## How to Use This File
1. **When adding a new quirk or preference**: append the next `Q-XX` row below.
2. **Automate when possible**: if it can be caught by code or browser math, add a matching ESLint rule or Playwright test and tag the test with `Q-XX`.
3. **Keep exceptions explicit**: intentional overrides (like bank brand hex colors) belong here instead of silent one-off hacks.

---

## Active Quirks & Regression Guards

| ID | Quirk / Decision | Why It Matters | Enforced By |
|---|---|---|---|
| **Q-01** | Pressing `Enter` inside Expense Form inputs blurs the input instead of submitting the form; `AutocompleteInput` defaults to `enterKeyHint="done"`. | Prevents accidental half-filled submissions on mobile keyboards. | Playwright (`tests/ui/quirks.spec.ts`) |
| **Q-02** | Empty, unfocused `<input type="time">` masks browser `--:-- --` segments (`.masked-time.is-empty:not(:focus)`) and shows a clean `Optional` placeholder. | Native time inputs look noisy/broken when blank on WebKit/Chromium. | CSS (`src/index.css`) + Playwright (`tests/ui/quirks.spec.ts`) |
| **Q-03** | `CollapsiblePanel` must never clip `BreakdownStatItem` bounds or focus rings (no negative-margin overflow). | Prevented left/right hover and focus clipping in Metrics breakdown lists. | Playwright (`tests/ui/quirks.spec.ts`) |
| **Q-04** | Card header drill-downs (`3 accounts >`, `December >`, `109 entries >`) must use `<CardHeaderLink>`, never a detached `<span>` + `<Button size="icon"><ChevronRight /></Button>`. | Eliminates dead space, removes the square icon-button box around a small chevron, and aligns flush-right with static counts. | ESLint (`design-system/card-header-link`) + Playwright (`tests/ui/geometry.spec.ts`) |
| **Q-05** | Multi-line rows (`TransactionRow`, `BreakdownStatItem`) pair left title and right amount on a shared `flex items-baseline justify-between` row. | Taller elements like `Pending` badges never push the title or amount out of alignment. | Playwright (`tests/ui/geometry.spec.ts`) |
| **Q-06** | Never add form reset/clear buttons when safe Back navigation already discards changes. Separate destructive actions visually/spatially and require confirmation. | Prevents accidental data loss with zero extra clutter. | Manual (`audit-ui`) |
| **Q-07** | External bank/wallet brand badges in `src/components/finance/Icons.tsx` (`SOURCE_COLOR_MAP`) are the **only** allowlisted location for hardcoded brand hex colors. | Preserves recognizable Philippine bank/e-wallet brand colors (MariBank, GCash, Maya, BPI, BDO, etc.) without leaking raw hex elsewhere. | ESLint (`design-system/no-hardcoded-colors` allowlist) |
| **Q-08** | Keep `#root { isolation: isolate; }` in `src/index.css`. | Guarantees Base UI portals (`Dialog`, `Select`, `Autocomplete`, `Toast`) always stack cleanly above sticky `PageHeader` elements. | CSS (`scripts/check-ui.mjs`) + Playwright (`tests/ui/quirks.spec.ts`) |
| **Q-09** | Keep native `<input type="date">`, `<input type="time">`, and `<input type="file">`; use `@base-ui/react` wrappers for all other interactive controls. | `@base-ui/react` does not ship native date/time/file pickers, and mobile OS date/time pickers are superior. | ESLint (`design-system/base-ui-primitives`) |
| **Q-10** | 4px spacing grid allows `0.5` (`2px`) **only** for tight optical micro-nudges (e.g. `gap-0.5`, `mt-0.5`, `p-0.5`), while banning all other half-steps (`1.5`, `2.5`, `3.5`) and arbitrary pixel spacing. | Keeps layout rhythm crisp on a 4px grid without making dense badge/subtitle stacks look loose. | ESLint (`design-system/spacing-4px-grid`) + Playwright (`tests/ui/geometry.spec.ts`) |
| **Q-11** | No redundant "Today's transactions" card on Home; recent transactions live in one unified card with status/type filters. | Avoids duplicate lists and keeps Home glanceable. | Manual (`audit-ui`) |
| **Q-12** | All horizontal progress/breakdown bars (`data-slot="segmented-bar"`) use gapped `rounded-sm` (`6px`) segments (`h-3.5` on summary cards with dot legends, `h-1` with `mt-2` on list rows) — never mixed `rounded-full` pill bars. | Keeps bar geometry and visual rhythm identical across Home, Metrics, Budgets, and Limits. | Playwright (`tests/ui/geometry.spec.ts`) |
| **Q-13** | Use one unified color for healthy/normal progress (`--success` for within-budget, `--foreground` for allocation) and reserve `--destructive` strictly for breached/over-limit states on a single focal text element per row (never color both Line 1 figure and Line 2 status red together). | Prevents visual noise and preserves clear Line 1 vs. Line 2 text hierarchy. | Manual (`audit-ui`) |
| **Q-14** | Full-page editors put primary **Save (`✓`)** in `<PageHeader>` right slot. Only use a `MoreHorizontal` (`...`) overflow menu for **2+ secondary actions**; a single secondary action (e.g. `Clear cap`) must be a direct `<Button variant="outline" size="icon">` opening its confirmation dialog. | Eliminates redundant taps for single actions while keeping editing headers consistent. | Playwright (`tests/ui/quirks.spec.ts`) + Manual (`audit-ui`) |
| **Q-15** | Prefer full-page `<PageHeader>` + `<Card>` editors with clean `gap-1` unlined rows over cramped scrolled modals or hairline dividers between every row; reserve `<Dialog>` for short 1–2 field prompts, confirmations, and multi-action option menus. | Gives multi-item lists breathing room and avoids crowded lines or nested scroll traps. | Manual (`audit-ui`) |
| **Q-16** | Quick-select preset chips must highlight the active value matching the input (`bg-foreground text-card`), and unbordered `ghost` buttons must never sit misaligned inward from flush-left edges due to invisible `px-4` padding. | Ensures clear active feedback and crisp vertical alignment across controls. | Playwright (`tests/ui/quirks.spec.ts`) + Manual (`audit-ui`) |
