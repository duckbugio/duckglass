# Lists and rows

How one entity looks in a list and what it offers, everywhere. Menu anatomy:
`menus.md`. Icons: `icons.md`.

## Three things next to every entity

Create them before the first screen of the entity, in the entity's own folder, and use
them everywhere it appears:

| Piece | What | Example name |
| --- | --- | --- |
| The row | One component that draws the entity from the full record | `InvoiceRow` |
| The icon and tone map | State or kind → `GlassIcon` and tone | `INVOICE_STATUS` |
| The items builder | A hook or pure function returning `MenuItem[]` for one record | `useInvoiceActionItems(invoice, {refresh?, only?})` |

**One entity, one component.** The same row draws the entity in its section, on a
dashboard, in a picker and in another record's sheet, from the full record. A trimmed
record or a tint passed in makes it another component: load the record instead.

## Which list

| Shape | Component (`@duckbugio/glass-ui`) |
| --- | --- |
| Records with a status that people open one at a time | `RecordList items renderItem rowLink activeId footer` with `RecordItem title trailing` and the meta line as children: `rowLink={(item) => sheet.link(item.id)}` makes each row a real link, `activeId={sheet.id}` marks the open one, `footer={<InfiniteListFooter …/>}` loads the next page. `onOpen` only for a row that opens no address |
| Columns, selection, bulk actions | `TableSelection` / `CardTable` with `useTableSelection` |
| Cards of settings-like items (integrations, keys, rules) | `ItemCardTwoRows` |
| A short group of rows (a hub, facts, actions, fewer than a screen) | `SettingsGroup` + `SettingsRow` |

Groups (by date, by owner) use the list's own group header, not a local heading.

## Row anatomy

| Slot | Holds |
| --- | --- |
| Leading | The entity's state icon in its tone, or the avatar of the person in charge. Muted when nothing is expected. Every row of a list carries one, so none shifts the titles |
| Title | The name. It has the row's width |
| Key figure | At most **one short token** beside the title: a count, an amount, a state word, an environment. Never a date or a moment |
| Reason (optional) | Why it is in this state, one line |
| Meta | One line, facts joined with " · ", the moment last (`humanDateTime(value, {compact: true})`) |
| Person | Avatar on every width in lists of work |
| Primary | At most one `Button` (`tone="tinted"`), only when the row has a next step the viewer takes from the list. A row that only opens something has none |
| Menu | `RowActionsMenu` on every row, fed by the items builder |

- **The title has priority.** Check the row at 390 px with a long title: it must not
  break into short lines because of what stands beside it.
- **The state is the leading mark**, with its words in a tooltip. No status badge or
  dotted pill in a row, no badge for an ordinary outcome ("Completed"): a muted check,
  a red cross, a muted stop for what the user ended.
- **Each fact once.** A status mark and a progress line do not both say "done".
- **One date format in a list.** Only through `@duckbugio/glass-intl/date`.
- **Long text**: the title gets `min-width: 0` and ellipsizes or wraps; controls are
  `flex: none`.
- **Fixed boxes** for avatars, state icons and counters; the slot exists when empty.

## Behaviour

- **A tap opens what the entity is now**: its record in a sheet over the list
  (`sheet.link(id)` on the row, so it is a real link). A live thing opens the thing; an
  ended one its results. Never the entity's settings: those are items of its "…". The
  whole row is the target; there is no separate "open" button or icon.
- **Long press** on touch and **"…"** with a pointer open the entity menu
  (`RowActionsMenu`). The same builder feeds the "…" in the sheet header and in every
  other screen the entity opens into.
- **A row action that needs the sheet** (history, notes, a confirmation with content)
  opens the sheet and runs there. The row never gets a shorter menu instead.
- **One list, the record in a sheet over it, on every device.** No split pane on a
  desktop and no pushed page on a phone for a record of a list.
- **URL.** Filters and scope live in the URL; the open record is the sheet's query
  parameter. Closing returns to the same position with the same filters.
- **Selection** uses `TableSelection` when the section has bulk actions.
- **Hover styles** inside `@media (hover: hover)`. Nothing is revealed only on hover.

## Paging and refresh

- Next page: `InfiniteListFooter count hasMore fetching loadMoreError loadMore` under
  the rows, inside the scroll owner. It appends and keeps scroll; a failed page shows
  retry in the footer. No "Load more" of your own, no page numbers for a feed.
- Pull to refresh: `ScrollArea onRefresh` on a page list. Await the list's own reload;
  keep filters and pages; keep the boundary mounted in loading, empty and failed
  states. Never in a sheet.
- A list that can exceed about 100 items is virtual (`performance.md`); the kit's table
  does it above its threshold.

## States

| State | Use |
| --- | --- |
| Loading | The list's skeleton (`RecordListSkeleton`, `RecordTableSkeleton`, `ItemCardTwoRowsSkeleton`) with the row's tracks and action footprint, `role="status"` |
| Empty collection | `EmptyState` with the section icon; what appears here; the create action if the viewer may create |
| Filtered zero | `EmptyState`: nothing matches; a `Button` that resets the filters |
| Failed | `DataFetchError fill onRetry` |
| No access | `EmptyState`: what is missing, who grants it |

Details and the rules that keep them apart: `states.md`.

## Devices

| | Desktop web, macOS | Phone web, iPhone | iPad | iPhone Duo |
| --- | --- | --- | --- | --- |
| Row | Meta inline; "…" on hover and focus, reachable by keyboard | Title takes the full width, state and meta below; long press | Regular width as desktop, compact as phone; "…" with a pointer | Closed: phone. Open: a full-bleed list becomes a card |
| List edges | Inside the 20 px gutter | Edge to edge; text and separators in the gutter | 16 to 20 px | Clears the side status bar |
| Long press | n/a | Native context menu with a lifted preview of the whole row (iPhone); the kit's menu on phone web | As iPhone | As iPhone |

## Must not

- A row that does not open on tap, or opens only from an icon button.
- Several buttons in a row; actions split between inline icon buttons and a menu.
- A row menu shorter than the sheet menu; a second hand-written list of the same actions.
- A `Pressable` with a label and button chrome (that is a `Button`); a pressable title
  with the browser's default button look.
- A status badge in a row; a status word in the meta line; a mark only on some rows.
- A date beside the title; two date formats in one list; figures mid-row.
- A local table, row grid, "load more" button or toolbar pill.
- A list and its record side by side in two panes; a detail page replacing the list.
- A record list inside a sheet as rounded cards with "Show more".
- An index as a `key` (`performance.md`).

## Acceptance

1. For a row in each state of the entity: the tap opens what the entity is now.
2. Long press, "…" and the sheet's "…" side by side: same items, order, icons.
3. A second long press on the same row after cancelling works.
4. Disabled items show their reason.
5. With the sheet open the page still shows its own lead and title; closing restores
   scroll and filters.
6. Every state of the table above was reached.
7. Long title, long meta, the largest text size: nothing slides under a control; every
   date in the list is in one format.
8. Next to the template's list at 1280 and 390, both themes: toolbar order and its gap
   to the first row, row height, leading mark, title and meta type, trailing edge, footer.
