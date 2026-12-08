# Entity detail sheet

**Use when** one record of a list, a board or a queue is opened to be read, acted on or
edited. **Not when** the thing has its own sub-navigation and is a destination in
itself: that is a nested page (a route with `parent`); ask before building one for a
record.

One archetype, two variants: **read** and **edit in place**. They share the chrome, the
order of regions and the menu rules. A read sheet goes **what it is, then what to do**:
description, facts, action rows.

Blocks: `../sheets.md`, `../lists-and-rows.md`, `../menus.md`, `../states.md`,
`../icons.md`.

## Reference

- The invoice sheet of the template: `templates/app/src/sections/invoices/InvoiceSheet.tsx`
  (`SheetProps`, `useSheetHeader`, `useSheetGuard`, groups of rows, `Dialog.Footer`),
  `sheets.ts` (`defineSheet`, `size: 'compact'`), and its items builder
  `useInvoiceActions.tsx` (`invoiceItems`, shared with the row).
- Captures in `templates/app/design/references/entity-detail-sheet/`:
  `record-iphone-{light,dark}`, `discard-guard-iphone-dark`, `swipe-guard-iphone-light`;
  across the Duo folds in `list-detail-sheet/sheet-{open,half-open,closed}-duo-light`.
  Not captured yet: web, iPad, macOS.

## Anatomy

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Shell | A `defineSheet` sheet; `size: 'compact'` for a short record, `'wide'` for content | The sheet, its header line and its scroll (the shell's) |
| 2 | Header | `useSheetHeader({title, subtitle, actions})` | Title: the entity or its kind, one line. Subtitle: when, how long, who. Actions: the entity menu |
| 3 | Header, trailing | `ActionsMenu` fed by the entity's items builder, with Refresh as the last item of its first group when the content can go stale | The entity's actions. Close is the shell's. No separate refresh button |
| 4 | Lead | State in its tone (the entity's map), person (`Avatar`). A primary `Button` only for a live thing the viewer enters | What it is and what state it is in, before anything else |
| 5 | Description | A bare group, no heading | What the record is, in its own words |
| 6 | Problem (conditional) | `Alert` by tone, or `DataFetchError` for a failed part | Why it failed, what to do. Directly under the lead |
| 7 | Facts | ONE `SettingsGroup` of `SettingsRow`s (name leading, value trailing as plain secondary text, chevron only when the row opens something), or `SheetSection` + `SheetFact` | Only what the header does not say and the reader needs. No ids, fingerprints or other technical values. Tags are one fact row, not chips |
| 8 | Action rows | ONE `SettingsGroup` after the facts: rows with a leading icon and a chevron, each opening **its own sheet over this one** | What to do with the record. A step the state requires stands first. Why the rows cannot run now: the group's `hint` |
| 9 | Long content | `SheetSection heading="content"` with `Markdown`, `CodeBlock`, a record list; raw key and value data as `SheetData` | Results, a summary, a log, history |
| 10 | Floating actions | `SheetFooter` | Save and Cancel in the edit variant; a decision the viewer must make |

The body is **one scrolling column with no tabs**. A second level (history, a check, a
short form) opens from its action row as its own sheet over this one, with its own
title and "…" (`../sheets.md`, "Sheets from a sheet").

### Edit in place

- Fields are the kit's form controls as rows of the same groups the read variant shows
  as facts (`settings-form-sheet.md`, region 3).
- Changes save on blur **or** with Save in `SheetFooter`; the sheet says which by
  having or not having a footer. Never both for one field.
- Unsaved changes guard every dismissal path. Refresh does not discard an edit.

## Behaviour

- **Opens over the page it came from**, never replaces it. The page beneath keeps its
  lead, title, highlight and scroll.
- **URL**: the sheet's query parameter. A cold link opens the sheet over its list.
- **Entity menu**: the same builder as the row: same items, order, icons; unavailable
  items disabled with a reason; destructive last after a separator. The sheet adds only
  Refresh. Groups in the order of `../menus.md`.
- **Refresh** reloads this record only. No pull to refresh in a sheet.
- **Dismissal**: swipe down, close, Escape, backdrop. Focus returns to the row.
- **Navigation inside**: `close()` from `SheetProps`, `useNavigation`, `useLinkProps`;
  never react-router's `useNavigate`.
- **Links to other entities** open that entity's own sheet or page, not a copy of it.
- **A row that repeats a menu item** runs that item of the one builder.
- A check the state requires is an action row; a check that is optional is a menu item.

## States

| State | Component |
| --- | --- |
| Loading the record | A skeleton of the groups when the layout is known, else `EmptyState loading fill`; the header shows the kind until the record loads (`SheetDef.title`) |
| Failed to load | `DataFetchError` with retry in the body; the header stays |
| Not found, no access | `EmptyState` with the section icon |
| A group whose feature is off, in progress or failed | `FeatureState` in place of that group |
| A group with no content | Leave the group out. No heading above "nothing" |
| Live record | Updates in place; the scroll position holds unless the viewer follows the tail |

## Devices

| | Desktop web, macOS | Phone web | iPhone | iPad | iPhone Duo |
| --- | --- | --- | --- | --- | --- |
| Presentation | `wide`: a layer over the page, content a centred 880 px column. `compact`: a centred card | Large sheet below the top safe area | UIKit page sheet, large detent, grabber, system dimming | Page sheet; long text capped | Clears the side status bar; fold with the sheet open |
| Header | One 44 pt line: title, then "…", close | The same | Native glass controls for "…" and close | As iPhone | 48 pt bar buttons, 12 pt apart |
| Menu | Anchored popup | System-style menu at its button | System menu at the native button | The same | The same |
| Text | `Text` variants | iOS text styles: rows 15/20, section names 13/18 medium, content headings 20/25 semibold | With Dynamic Type | The same | The same |

## Copy

- The sheet title names the entity or its kind, one line. Section names are nouns in
  sentence case. Fact rows are "label, value".
- Status wording comes from the entity's map: the same words as in the row.
- Action rows are named as the reader's apps name them. Dates per `../copy.md`.

## Must not

- A page instead of a sheet; a sheet that puts Back into the header beneath.
- Tabs or `SheetTabs` splitting one reading flow.
- Double side insets (content padding on top of the sheet's); the first row touching
  the header; a local scroll.
- A short form (rename) opened as a full sheet.
- A refresh button beside an entity menu; pull to refresh.
- A second, hand-written or shorter menu.
- A state or a status as a line of text; a status badge repeating the primary button.
- A row of action buttons; two primary actions; a lone primary button on top of the
  content; a disabled action with no reason.
- A sheet that reads as the entity's settings.
- A row value in another size than its name; a block repeating a row; a fact on screen
  twice.
- A heading over a group whose content says what it is; tags as chips; technical ids.
- An inline form under a section; a check's result as a status line over an empty log.
- A record opened from this sheet drawn inline under its list.

## Acceptance

1. `../sheets.md` checks: one header line, one side inset, first row 16 px below the
   header, one background, content scrolls to the edge and, on the iPhone simulator,
   fades under the header.
2. Opened by URL and by tap: the header beneath is the list's; content beneath did not
   shift.
3. Header "…" and the row's long press side by side: same items, order, icons; on iOS
   the native menu draws the same artwork.
4. Refresh is an item of the "…" and reloads this record only. Swipe down from the top
   of the content dismisses.
5. Every state above was reached, including each feature state.
6. Next to the template's record sheet at 1280 and 390, both themes, and on the iPhone
   simulator.
7. Long title, long values, the largest text size.
8. The record in each state it can be in: the sheet shows what it is now, no label says
   what the primary button says, no fact is on the screen twice.
9. Read top down: description, facts, action rows. Every action row has an icon and a
   chevron and opens its own sheet; each was opened.
