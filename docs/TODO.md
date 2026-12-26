# Product TODOs

## Expense form

- [x] Expand Catalog Quick-Fill to search both the Catalog Lookup sheet and previously saved expenses. Selecting a previous expense should reuse its relevant details without treating it as a catalog-linked item.
- [x] Separate “Account” from “Store / Platform” in the expense form and sheet data model, so a purchase can identify both where it was bought (for example, Shopee) and how it was paid (for example, Maya). Clearly label whether each quick-fill suggestion comes from the Catalog or Recent expenses.

## App-wide polish

- [x] Revisit the loading spinner speed and motion. The shared animation was slowed, but it still feels too fast; tune it further across all pages and previews.
- [ ] **Skeleton loaders:** Add skeleton loading placeholders on cards and transaction lists while data fetches instead of blocking with a full-screen spinner.
- [x] **Shared component library in `Theme.html`:** Consolidate reusable UI components (`.status-tag`, `.surface-card`, `.chip-tab`, `.category-pill`, buttons, and modals) into `Theme.html` so every page and preview shares one source of truth without duplicating styles.

## Home

- [x] Add a **Today's transactions** card above **Recent activity** (and rename **Recent activity** to **Recent transactions**) so today's entries are visible at a glance without being pushed down by future-dated `Expected` / `Unpaid` transactions, while keeping all transactions (including future ones) accessible in **Recent transactions** and **See all**. Expose `dateIso` (`YYYY-MM-DD`) on each transaction from `Code.gs` for reliable today filtering.
- [x] **View, edit, and delete transactions:** Clicking an individual transaction row should open its details (reusing the `ExpenseForm` / New Entry page layout) so the user can view all fields, edit & save changes back to the sheet row, or delete the transaction with confirmation.
- [ ] **Optimize delete time:** Speed up deleting a transaction (avoiding the extra round-trip reload of all expenses after delete, e.g. returning updated home data directly or applying an optimistic update).

## Sources & Balances

- [x] **Separate money sources from transactions:** Move account/wallet balances (e.g., MariBank, GCash, Maya) out of the regular expense/transaction list into their own data model so starting/current balances don't clutter Recent/All transactions or tag filters.
  - Add a **Sources** section on Home (expandable to its own page) showing cards for each source; clicking a card lets you set its balance and type (**Spendable** / **On Hand** vs **Savings**).
  - Rename **Account** to **Source** in the expense form, and deduct expenses from the selected source's balance automatically.
  - Review and standardize **"On Hand"** terminology across the app (consider **Spendable** or **Available** for money you can spend).
- [ ] **Transfer between sources:** Add a lightweight "Transfer" action inside **Sources** to move money between two sources (e.g., MariBank → Maya) without cluttering the New Entry transaction types.
- [ ] **Expound Savings sources & Cash flow tracking:** Give `Savings` source types a transaction list of their own (deposits/withdrawals) so **Metrics → Cash flow → Savings** can derive monthly savings from savings transactions instead of reading the current `Savings` source balances directly.

## Archived

- [x] Rebuild the dashboard Categories section as a breakdown of spending by category.
- [x] Show daily average spending (`Avg ₱X / day`, total ÷ days elapsed) as a pacing stat in the Categories section or dashboard.



