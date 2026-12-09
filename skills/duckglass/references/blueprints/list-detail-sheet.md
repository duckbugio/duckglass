# List with a detail sheet

**Use when** the section is a collection of records with a state that people open one
at a time: invoices, customers, orders, runs, notes. **Not when** each item waits for
the viewer's decision (decision queue), items move through stages (board), or the items
are documents in a tree (browser with a reader): see `other-archetypes.md`.

Blocks: `../lists-and-rows.md`, `../menus.md`, `../chrome.md`, `../filters.md`,
`../states.md`, `../icons.md`. The detail is `entity-detail-sheet.md`.

## Reference

- The template's Invoices, in `templates/app/src/sections/invoices/`: `InvoicesPage.tsx`
  (page, toolbar, facets, `useHeaderTitle`, every state), `InvoiceRow.tsx` (the kit's
  `RecordItem` with the state mark of `invoiceStatus.tsx`), `useInvoiceActions.tsx` (the
  one items builder, `invoiceItems`), `useInvoiceFacets.ts`, `sheets.ts` (`defineSheet`);
  the section in `src/manifest.ts` and the route with `sheets` in `src/routes.tsx`. The
  states come from `src/mock/scenario.ts` (`?scenario=…`).
- Captures in `templates/app/design/references/list-detail-sheet/`:
  `list-web-{light,dark}`, `list-web-mobile-{light,dark}`, `list-iphone-{light,dark}`,
  `list-ipad-{light,dark}`, `list-open-duo-{light,dark}`, `list-closed-duo-{light,dark}`,
  `filtered-iphone-light`, `search-iphone-light`, `search-keyboard-iphone-light`,
  `sheet-open-duo-light`, `sheet-half-open-duo-light`, `sheet-closed-duo-light`. Not
  captured yet: macOS; loading, empty and failed.

## Anatomy

Top to bottom. Nothing else stands between these regions.

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Frame | `Page` → `Toolbar` → `ScrollArea` → `PageContent` (`@duckbugio/glass-ui/page`) | One toolbar outside the scroll owner, one scroll owner |
| 2 | Title | `useHeaderTitle(title, subtitle?)` | The section title; a live status line as the subtitle ("3 due") |
| 3 | Toolbar, leading | `PageTabs` first when the section has views (`/page`), then `Filters facets onClear` (`/filters`), shortcuts in its `leading` | The section's views, then its facets, each declared once |
| 4 | Toolbar, trailing | `SearchField`, `ActionsMenu`, `SettingsButton`, `CreateButton` | Search, section actions, section settings, create last. Only the ones the section has |
| 5 | Summary (optional) | `StatusCards` for counters that filter the list; `SummaryCard` (root) for the money or share of the list at a glance (one figure, the done share, two or three short facts) | Omit when there is nothing to count. One summary per page |
| 6 | Rows | `RecordList` with one row component for the entity (or `TableSelection` for columns and bulk actions). A list grouped under headings (by person, by month, by supplier) is one `RecordList title aside` per group: the group's name, and its one figure trailing | Leading state mark, title, one key figure, one meta line, `RowActionsMenu` |
| 7 | Footer | `InfiniteListFooter` | Next page, loading, retry |

### Grouped under headings, with a summary

A list whose records belong to someone or somewhen (debts by person, payments by
month, invoices by supplier) keeps the same regions: the `SummaryCard` of the whole
list (region 5), then one `RecordList title aside` per group (region 6), groups in the
order people look for them (most overdue first, then by name or date). A group is never
a card around rows, a hand-made heading or a `Stack` of `Text`: the kit draws the title
at section-name size and the figure on the rows' trailing edge. A group with no rows
is left out, not shown with its heading over a quiet line. When the page has `PageTabs`,
a group is never titled with the name of the tab above it.

The manifest side: one `SectionDef` (with `useBadge` when the section has a count worth
showing in navigation) and one route with `sheets: [recordSheet]`.

## Behaviour

- **Tap**: the row opens the record in its sheet over the list
  (`{...sheet.link(record.id)}`), the row marked `active` while its sheet is open. What
  the entity is now, never its settings.
- **Long press / "…"**: the entity menu from the items builder; the same builder feeds
  the "…" in the sheet header.
- **Primary button**: at most one per row, only for a next step taken from the list.
- **Create**: `CreateButton` opens the short form dialog (or the new record's sheet
  when creation needs no input first). Never a create button in the page body, except
  as the action of the empty state.
- **URL**: filters and scope in the URL or page state; the open record is the sheet's
  query parameter. The list keeps its lead, title, highlight and scroll under the sheet.
- **Back and close**: return to the same position with the same filters.
- **Refresh**: pull to refresh on touch through `ScrollArea onRefresh`; this list only.
- **Search and filters**: where `../chrome.md` says; the page only declares them.
- **Selection**: `TableSelection` when the section has bulk actions; they go into the
  page's `ActionsMenu`.

## States

| State | Component | Text |
| --- | --- | --- |
| Loading | The list's skeleton with the row's tracks, `role="status"` | None |
| Empty collection | `EmptyState` (section icon by context) | What appears here; the create action if the viewer may create |
| Filtered zero | `EmptyState` | Nothing matches; a `Button` that resets filters |
| Failed | `DataFetchError fill onRetry` | What could not be loaded |
| No access | `EmptyState` | What is missing, who grants it |
| Next page | `InfiniteListFooter` | Loading, then retry on failure |
| Feature off for the section | `FeatureState` in place of the list | |

The toolbar stays in every state, its items disabled rather than removed. The
pull-to-refresh boundary stays mounted in loading, empty and failed states.

## Devices

| | Desktop web, macOS | Phone web, iPhone | iPad | iPhone Duo |
| --- | --- | --- | --- | --- |
| Toolbar | Filters lead, search and actions trail, create last with its label | Actions in the header as icons, `+` last; filter pills in one strip; search beside the dock | Filter rail; search and actions trailing | Open: actions as an icon column in the side bar |
| Row | Meta inline; "…" on hover and focus | Title takes the width, state and meta below; long press | As desktop when regular, as phone when compact | Open: a full-bleed list becomes a card |
| List edges | Inside the 20 px gutter | Edge to edge; text and separators in the gutter | 16 to 20 px | Clears the side status bar |
| Detail | A layer over the page (`wide`) or a centred card (`compact`) | Large sheet; UIKit large detent on iPhone | Page sheet | Sheet clear of the side bar |

## Copy

- The section title is the plural noun: "Invoices".
- Counts are phrases through `countText`: "3 invoices due". Never `Label: N`.
- Empty: "No invoices yet" plus one sentence. The create button names the action:
  "Create invoice"; the dialog is "New invoice" with "Create".
- One meta line, facts joined with " · ", the moment last.

## Must not

- A row that does not open on tap, or opens only from an icon button.
- Actions split between inline icon buttons and a menu; a row menu shorter than the
  sheet menu.
- A detail page that replaces the list; a list and its record in two panes.
- A status badge in rows; a status word in the meta line.
- A local table, row grid, "load more" button, toolbar pill, search field in the body.
- `toolbarOverlay={false}` on a list page.
- A heading in the body repeating the header title or the selected tab.
- A record list inside a card (`Card` around `RecordList`), a card per record with its
  own primary button, or a summary built from `Card` + `Text` instead of `SummaryCard`.
- Two figures in a row's trailing (a total over a remainder): the row shows the one that
  needs action; the rest is in the sheet.
- A facet list declared twice; a filter drawer of the page's own.
- A bottom padding "for the tab bar"; a second scroller around the list.

## Acceptance

1. Tap, long press and "…" on a row do what Behaviour says, on touch and with a
   pointer; the tap is checked on a row in each state of the entity.
2. Row menu and sheet menu side by side: same items, order, icons.
3. With the sheet open, the page still shows its own lead and title; closing restores
   scroll and filters. Open the sheet by URL: the same.
4. Every state of the table above was reached.
5. Next to the template's list at 1280 and 390, both themes, and on the iPhone
   simulator: toolbar order and its gap to the first row, row height, leading mark,
   title and meta type, trailing edge, footer.
6. Long title, long meta, the largest text size: nothing slides under a control.
7. The section's badge in the sidebar and dock follows the data after an action.
8. `../chrome.md` acceptance for this section.
