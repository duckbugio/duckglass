# Sheets

Every sheet looks and moves the same: record, editor, settings, filter, nested step.

## Which shell

| Need                                                 | Use                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| A record, a long editor, content with its own scroll | A `defineSheet` sheet from `@duckbugio/glass-shell`, addressed by a query parameter (`shell.md`) |
| Settings that belong to a page                       | A route with `layer: 'settings'`, opened by `SettingsButton href`                                |
| A short form: rename, add, a 2 to 6 field create     | `Dialog` (`blueprints/short-form-dialog.md`). Never a full sheet                                 |
| A filter on touch                                    | `FilterSheet`, opened by `Filters` itself                                                        |
| A decision                                           | `ConfirmDialog` / `ConfirmDeleteModal`                                                           |
| A sheet with no URL (a transient picker)             | `DetailSheet` from `@duckbugio/glass-ui/page`, opened by state                                   |

Never a new `role="dialog"` portal, a wrapper component over `Dialog`, or `createPortal`
for an overlay: overlays go through the kit's stack so native layers, focus and
background inertness stay right.

## Size

`defineSheet({size})`, default `wide`. It matters on a wide window (desktop web,
macOS); phones and iPad present both as their sheet.

| Size      | For                                                             | On a wide window                                                                  |
| --------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `wide`    | Content records: a log, a document, a conversation, a long read | The surface and scroll take the full width; content is a centred column of 880 px |
| `compact` | Forms, settings, short records (a few facts and actions)        | A centred card of about 700 px over a dimmed backdrop, sized to its content       |

On iPad a short sheet uses the 540 pt form width. Do not stretch two controls across a
page sheet; long text is capped.

## Rules

| Part              | Rule                                                                                                                                                                                                                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header            | Title and controls share one 44 pt line and never overlap. When, how long or who goes under the title as the quiet `subtitle`, not into the body. Name the sheet from inside with `useSheetHeader({title, subtitle, actions})`                                                                                                                                   |
| Header order      | Trailing: the entity "…" (`ActionsMenu` from the entity's items builder), then close. Close is the shell's. Clear and similar actions of a sheet stand here, never under the options                                                                                                                                                                             |
| Nested step       | Back on the left, close on the right, its own name as the title                                                                                                                                                                                                                                                                                                  |
| Side inset        | One left and right inset, owned by the sheet (the page's own: 20, 16 or 12 px). Content declares none: no padding on the sheet's content, no second inset in a native sheet                                                                                                                                                                                      |
| First row         | Clears the header by a group's gap, 16 px                                                                                                                                                                                                                                                                                                                        |
| Background        | One, from the header to the bottom edge                                                                                                                                                                                                                                                                                                                          |
| Picture on top    | `Dialog.Body cover={…}`: edge to edge and up under the header, which stands over it. Never negative margins of the app's own                                                                                                                                                                                                                                     |
| Scroll            | One scroll owner: the shell's `ScrollArea` + `PageContent` that wraps a `defineSheet` sheet. Content scrolls to the edge with its clearance inside, and on iOS fades under the header. Do not write a local scroll. Only a sheet that lays out its own regions says `scroll: 'own'`, and then uses `ScrollArea` itself (with `useSheetUnderHeader` for the fade) |
| Parts             | **No tabs in a sheet.** Segmented tabs do not swipe on iOS and split one reading flow. Parts are rows of a group that open their own sheet over this one                                                                                                                                                                                                         |
| Bottom actions    | `SheetFooter` floats over the scroll (Save and Cancel of an edit, a decision the viewer must make). `Dialog.Footer` ends a form                                                                                                                                                                                                                                  |
| Refresh           | An item of the sheet's "…" menu, last in its first group. Only a sheet with no entity menu gets a header refresh button. Never pull to refresh in a sheet                                                                                                                                                                                                        |
| URL               | The query parameter of `defineSheet`. The page beneath does not change                                                                                                                                                                                                                                                                                           |
| Navigation inside | The kit's (`useNavigation`, `useLinkProps`, `useSpaLinkProps`, `sheet.close()`), never react-router's `useNavigate`                                                                                                                                                                                                                                              |
| DOM checks        | A native sheet is another document. Test nodes with `isElement`, `isHTMLTag`, `isSvg` from `@duckbugio/glass-ui`, never `instanceof` (lint: `glass/no-dom-instanceof`), or clicks and icons inside sheets stop working                                                                                                                                           |
| Unsaved changes   | Guard every dismissal path (swipe, close, Escape, backdrop, Back). A `SheetDef` has no guard field: the sheet's content calls `useSheetGuard(dirty)` from `@duckbugio/glass-shell`, which asks "Discard changes?" first; the native page sheet asks React first through `nativeDismissGuard`. Model: `InvoiceSheet.tsx` in the template                          |

## Sheets from a sheet

A second level (history, a check, a terminal-like live view, a short form) opens from
its row as **its own sheet over the parent**, with its own title and "…". Never drawn
inline under the parent's list.

| Kind              | Rule                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A one-off check   | Runs when its sheet opens. The outcome is an `EmptyState` with a large icon: loading, then the result with its reason and "Check again". Never a status line over an empty log |
| A live session    | Its own sheet, content edge to edge; closing a live session asks first, and so does closing the parent with sessions open                                                      |
| Records (history) | An edge-to-edge record list, no cards, no rounded cells, next page on scroll with `InfiniteListFooter`; never "Show more". A record opens as its own sheet                     |
| A short form      | A `Dialog`; never an inline field and buttons under a section                                                                                                                  |

## Devices

| Desktop web, macOS                                                                        | Phone web                                               | iPhone, iPad                                                                                 | iPhone Duo                                           |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| A layer at the bottom of the page (`wide`) or a centred card (`compact`); dialogs centred | Bottom sheet; large sheets fill below the top safe area | UIKit page sheet with detents, grabber and system dimming. UIKit owns movement and dismissal | Clears the side status bar; fold with the sheet open |

Dismissal everywhere: swipe down, close, Escape, backdrop. Focus returns to the row or
control that opened the sheet.

## Must not

- A page instead of a sheet for a record of a list.
- Tabs or `SheetTabs` splitting a sheet's content (a segmented control is for a value
  choice only).
- Double side insets; the first row touching the header.
- A refresh button beside an entity menu; pull to refresh in a sheet.
- A header, a close button or a title bar drawn inside the content.
- A short form opened as a full sheet.
- A local scroll container, `overflow: auto` on the content, a fixed footer.
- `position: fixed` inside a sheet; a transform or clip on a wrapper of native controls.
- `useNavigate` inside a sheet; a sheet not listed in its route's `sheets`.

## Acceptance

1. Measure, do not eyeball: the left and right inset of the first group is the sheet's
   one inset, with no content padding added; first row top minus header bottom is 16 px.
2. Title and controls do not overlap with a long title and the largest text size.
3. Swipe down from the top of the content dismisses; nothing else takes that gesture.
4. Open by URL: the page beneath has its own lead and title and did not shift.
5. Light and dark; Reduce Transparency falls back to the solid surface.
6. A sheet with an entity menu has no separate refresh button.
7. On the iPhone simulator, scroll every sheet, forms included: content fades under the
   header; none is cut by a hard edge.
8. The "…" stands before the close control and no two header controls overlap.
9. iPhone Duo: open the sheet closed, unfold, fold: the sheet stays, clear of the bar.
