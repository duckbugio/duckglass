# Menus

One anatomy for every menu of actions, and how it differs from a menu of choices.

## Two kinds

| | Action menu | Selection menu |
| --- | --- | --- |
| Component | `RowActionsMenu`, `ActionsMenu`, `DropdownMenu presentation="actions"` | `Filters` facets, `Select`, `SegmentedRadioGroup`; `FilterSheet` on touch |
| Phone | System-style menu at its button | Sheet |
| Items | Verbs with icons | Values; a trailing checkmark on the selected ones |

A `DropdownMenu` of actions **without** `presentation="actions"` opens a sheet on a
phone, which is for choices: a defect. `RowActionsMenu` and `ActionsMenu` set it.

## Item shape

`MenuItem` from `@duckbugio/glass-ui`:

```ts
{id, text, icon, action, disabled, description, theme}   // and {type: 'separator'}
```

- `id` keeps an action's identity when items change. Always set it.
- `icon` is a `GlassIcon` (`icons.edit`, or the app's `defineIcon`). The native menu
  reads its SF Symbol from the icon; an app never types a symbol name.
- `theme: 'danger'` only on the destructive item.
- `description` is the second line: the reason an item is disabled.

## One items builder per entity

Next to the entity. **Every** menu of the entity calls it: the row "…", the long press
and native context menu, the "…" in its sheet header, and the "…" of any other screen
the entity opens into (a full-screen editor, a live view).

```ts
// templates/app/src/sections/invoices/useInvoiceActions.tsx
export function invoiceItems(invoice: Invoice, place: 'row' | 'sheet', run: InvoiceRun): MenuItem[]
export function useInvoiceActions(invoice: Invoice, place: 'row' | 'sheet'): MenuItem[]
export function InvoiceActionsProvider({children}): JSX.Element // one delete dialog
```

- An item appears by the kind of entity and the viewer's rights, never by where the
  menu is shown. Allowed differences: an action that names the place ("Open" on a row)
  and Refresh (only the sheet has it, last in its first group). The builder is a pure
  function of the record, the place and what each item runs; the hook supplies `run`.
- **What the items share lives once, above them**: the delete confirmation is one
  `ConfirmDeleteModal` in `InvoiceActionsProvider`, which wraps the page once and the
  sheet once; a row never mounts its own dialog. A row of the sheet that repeats an
  item (the footer's Mark paid) runs `useInvoiceRun(invoice).markPaid`.
- **Unavailable is disabled, not hidden.** An action that exists for the entity is
  always in its menus. When it cannot run now, the item is `disabled` and `description`
  says why. One function decides this for every place. An item is absent only when the
  action never applies to this kind of entity or the viewer has no right to it.
- A new action is added to the builder; then both menus are opened and compared.
- The builder is a hook or a pure function called once per open menu or per list, not
  rebuilt inside every row render with new closures (`performance.md`).
- A decision that starts work or cannot be undone is confirmed in **one** dialog shared
  by every entry point (`feedback.md`).

## Groups and order

Fixed for every entity. A group may be empty; the others keep their order.

| # | Group | Examples |
| --- | --- | --- |
| 1 | Open and navigate | Open, Open in browser, Go to parent; **Refresh last, in a sheet's menu only** |
| 2 | Edit | Rename, Edit, Move, Change status; then a secondary check |
| 3 | Share and copy | Copy link, Share |
| 4 | Run and change state | Start, Restart, Stop, Mark paid, Archive |
| 5 | Export | Download, Export |
| 6 | Destructive | Delete, Remove |

The builder emits `{type: 'separator'}` between non-empty groups only: build the groups,
drop the empty ones, then join. Never a leading, trailing or doubled separator.

## Emphasis

- **Destructive last**, after a separator, `theme: 'danger'`, confirmed with
  `ConfirmDeleteModal` (deletion) or `ConfirmDialog` (another decision).
- No `theme` on any other item. A recommended action is the row's primary `Button`, not
  a coloured menu item.
- Every item has its own icon; no two items of a menu share one. A choice with no
  obvious icon does not belong in the menu.

## Copy

- Verb first, sentence case: "Rename", "Copy link", "Restart".
- The object only when ambiguous ("Open invoice" beside "Open customer").
- "…" only when the item opens a step that asks for input before acting.
- The same verb as the dialog it opens and that dialog's submit button.
- A toggle names what will happen ("Pause"), not the current state.
- The edit item is "Edit" everywhere, never "Change …".
- No internal or implementation terms. Every language in the same change.

## Length

- Up to seven actions. More: move rare ones into the sheet as rows.
- No submenus of mixed actions. A choice among many values (move to, assign) opens a
  dialog or a picker.
- One action is a `Button` or `IconButton`, not a menu.

## Page menus

The page's own `ActionsMenu` in the `Toolbar` (bulk and section actions: "Mark all
paid", "Export") follows the same anatomy: ids, icons, groups, destructive last,
disabled with a reason. It is a different list from the entity's builder; never mix
entity actions into it.

## Devices

| Desktop web, macOS | Phone web | iPhone, iPad | iPhone Duo |
| --- | --- | --- | --- |
| Anchored popup; "…" visible on hover and focus | System-style menu at its button; long press on a row | System menu at its native button; native context menu with a lifted row on long press. Groups become inline sections, `description` the subtitle, `theme: 'danger'` the destructive style | As iPhone |

A gap between the web menu and the native one (missing separators, a symbol in place of
artwork) is bridge work: report it to duckglass with a capture of both and keep the
destructive item last and `danger`. Never work around it in a page (`native.md`).

## Must not

- A second, hand-written or shorter list of an entity's actions.
- An item hidden because it cannot run right now.
- A coloured item that is not destructive; a destructive item not last or not confirmed.
- A `DropdownMenu` of actions without `presentation="actions"`.
- Two items with one icon; an item without an icon beside items that have one.
- A hand-made popover list; `role="menu"` in app code (lint: `glass/no-raw-controls`).
- A screen of the entity without its "…".
- `items={[{…}]}` at a row or in a sheet: the items come from the builder.

## Acceptance

1. Row "…", long press and the sheet or header "…" side by side: same items, order,
   separators and icons; the sheet adds only Refresh at the end of group 1.
2. Groups in the order above; separators only between groups.
3. Only destructive items are coloured; each is confirmed, by the same dialog from
   every entry point.
4. Each temporarily unavailable action is present, disabled, with its reason.
5. On the iPhone simulator: the native menu compared by eye with the web menu
   (grouping, destructive style, artwork). List each gap in the report.
6. A capture pair per entity in `design/references`: `<entity>-row-menu-<device>.png` and
   `<entity>-sheet-menu-<device>.png`, web 1280 and iPhone at least, opened on the same record.
   The pair is the proof of 1.

Checks: lint `glass/menu-items-builder` refuses items written in place at a row or in a sheet;
`glass doctor` (`row-menus`) lists each row file (`*Row.tsx`), or list whose rows open a
record, that renders a `RecordItem` without a `RowActionsMenu`: every entity on that list needs
its menu; only a read-only record (a payment, a log) may stay without one, said in the report.
