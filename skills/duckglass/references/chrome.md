# Chrome: where things stand and what taps do

The shell owns all of it. A page registers its title, actions, search and filters
through the kit and never places them.

## Declared once, placed per device

A page is `Page` → `Toolbar` → `ScrollArea` → `PageContent`. What goes into the
`Toolbar`, in source order page views, filters, search, actions, settings, create. The
`Toolbar` holds only `PageTabs`, `Filters`, `SearchField`, `ActionsMenu`,
`SettingsButton`, `HelpButton` and `CreateButton` (lint: `glass/toolbar-children`):

| Declared once                                                                                         | Desktop web, macOS                                                         | Phone web, iPhone                                                                                                                               | iPad regular                            | iPhone Duo open             |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | --------------------------- |
| `PageTabs value items aria-label` (the page's views, first; each a link, a choice replaces the entry) | Leading the toolbar, before the filters                                    | Phone web: its own full-width row above the filter strip, never scrolled with it. iPhone: the system segmented control on that row              | Leading, beside the filter rail         | As iPad                     |
| `Filters` (facets defined once)                                                                       | Leading strip, anchored menus, measured overflow into a "Filters" launcher | One pill strip (native on iPhone); every filter opens `FilterSheet`                                                                             | One native rail that scrolls as a whole | As iPad                     |
| `SearchField`                                                                                         | Trailing field                                                             | A circle beside the tab bar that opens into a full-width field over the keyboard; closes with a trailing ×, clearing is a separate field action | Trailing                                | Trailing                    |
| `ActionsMenu`, `SettingsButton`, `HelpButton`                                                         | Trailing group                                                             | Header trailing icons, native menus                                                                                                             | Trailing                                | Icon column in the side bar |
| `CreateButton`                                                                                        | Last, with its label                                                       | Header, icon-only `+`                                                                                                                           | Last                                    | Side bar                    |
| `useHeaderTitle(title, subtitle?)`                                                                    | Page heading, left-aligned                                                 | At a first screen with nothing before it, large on the left; elsewhere centred, one line, fading at the edge                                    | Heading                                 | Heading                     |
| `useHeaderAction(action)` (a page or a sheet)                                                         | Header control                                                             | Native bar button                                                                                                                               | The same                                | The same                    |

Order in the toolbar everywhere: **page views first, then filters; search, settings,
help and other actions trail; create is last.** Only the ones the section has. One create action per
page; related secondary actions share one menu when space is tight.

A section with no `SearchField` sets `dockSearch: false` in the manifest, so the phone
keeps no empty search circle.

## The leading control

Exactly one, chosen by the shell from the route:

| Route                                                                                                                   | Lead                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A root (no `parent` in its handle)                                                                                      | Menu (reveals the drawer) on compact layouts; nothing where the sidebar is visible                                 |
| A nested route (`parent`)                                                                                               | Back to that parent                                                                                                |
| A nested route whose parent stands beside it on a desktop (`split`: a settings hub's section, a list beside its record) | Back on compact layouts; nothing where the parent is visible                                                       |
| A nested route that draws its own Back underlay (`ownsBackUnderlay`: a chat thread over its list)                       | Back as any nested route; the shell's underlay is skipped so the page's own one keeps the parent's native controls |
| A page under an open sheet                                                                                              | Unchanged: the list keeps Menu, its title, highlight and scroll                                                    |

Never Menu beside Back. Never a Back button, a close button or a title bar drawn by a
page. A page that needs a different lead asks first; it does not draw one.

## Taps

| Tap                                                           | Does                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A sidebar, drawer or dock item                                | Opens the section. A real link: Cmd/Ctrl+click opens a new tab                                                                                                                                                                                                                                        |
| The active dock tab, at its root                              | Scrolls the content to the top                                                                                                                                                                                                                                                                        |
| The active dock tab, from a nested screen                     | Returns to the tab's root                                                                                                                                                                                                                                                                             |
| The header title or the status-bar area                       | Scrolls to the top; yields to the top overlay                                                                                                                                                                                                                                                         |
| Menu                                                          | Reveals the drawer; the reveal follows the finger                                                                                                                                                                                                                                                     |
| Back, or the edge swipe                                       | Goes to the route's `parent`, revealing the actual previous screen; scroll restored                                                                                                                                                                                                                   |
| "Menu", the last tab of a fixed dock (`dock` in the manifest) | Opens a page of the shell's own (`/more`): the workspace, every section that is no tab, and the person's picture in the header. `moreRows` gets a group's rows as `children` and places rows of the app's own around them, `more` closes the page (groups, a `FloatingMenu`). There is no drawer then, and a page's search stays in the header |
| A section that is no tab                                      | Lies over the screen it was opened from, in that screen's tab: Back returns there; opened cold it returns to "Menu"                                                                                                                                                                                   |
| A tab of a fixed dock                                         | Returns to the screen and scroll it was left at; a tap on the open tab goes to its first screen, the next one scrolls to the top                                                                                                                                                                      |
| A swipe across a root screen                                  | Nothing by default: tabs switch by tap, as in the system's apps. `tabSwipe: true` in the manifest moves to the dock tab beside; only for tabs read one after another, like pages                                                                                                                      |
| A row                                                         | Opens the record. Long press opens its menu                                                                                                                                                                                                                                                           |
| A filter pill                                                 | Opens the filter: a menu with a pointer, a sheet on touch                                                                                                                                                                                                                                             |
| Search                                                        | Focuses the field and brings up the keyboard                                                                                                                                                                                                                                                          |

All of these work without a line of app code. If one does not, the manifest or a route
handle is wrong (a missing `parent`, a sheet not listed on its route, a section `path`
that does not match), not the shell.

## Under a sheet

A sheet is addressed by a query parameter, so the page beneath is the same route: its
lead, title, highlight and scroll do not change when the sheet opens by a tap or by a
URL. Search and filters are not placed inside a record sheet; a sheet that picks from a
long list uses the picker's own search. Refresh in a sheet is an item of its "…" menu
(`sheets.md`).

## Refresh

| Where                | How                                                                                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A page list on touch | Pull to refresh through `ScrollArea onRefresh` (or the table's `onRefresh`). It reloads this list only and keeps filters and pages. The boundary stays mounted in loading, empty and failed states |
| Desktop              | Live or revalidated data; no gesture                                                                                                                                                               |
| A sheet              | An item of the sheet's "…" menu. Never pull to refresh: the pull is the swipe that dismisses the sheet                                                                                             |

Never refresh every cached query or reload the page for this gesture.

## Adding or moving a section

One edit: the manifest's `sections` (and `groups` when the dock changes). Sidebar,
drawer, dock, native tab artwork, highlight, title and the empty-state icon follow. A
nested route gets `parent` in its handle. There is no second list to keep in sync; if
you find yourself editing one, it should not exist.

## Signed out

`manifest.signedOut`: a signed-out visitor of any route is sent to
`redirect(returnTo)` and comes back after signing in. The sign-in page is a
`layout: 'standalone'` route (`blueprints/standalone-page.md`).

## Must not

- A second header, toolbar row, viewport or drawer; a `position: fixed` control.
- Per-page safe-area padding, `100vw`, `100dvh - header` arithmetic, keyboard offsets.
- A branch on the platform in a page.
- Search or the create button in the page body.
- `onClick` navigation without `href`.
- A touch, `popstate` or `hashchange` listener for navigation; `history.back()` or
  `pushState` (lint: `glass/no-navigation-handlers`). Back is `parent`; a programmatic
  move is `useNavigation().navigate`.
- A one-item dock (the shell does not render it: regroup the sections instead).
- A decorative blur or gradient behind the dock or the header.

## Acceptance

Run for the section in view, on each device the change touches:

1. Root: one leading control, the title on one line, the trailing group in the order
   above, create last.
2. Nested route: Back appears and goes to the right parent, by button and by swipe; the
   parent is visible under the swipe.
3. Each sheet of the section, opened by tap and by URL: the header beneath is unchanged.
4. Search in its place per device: open, type, clear, close; dock and list do not move.
5. Filters lead on desktop; pill strip and `FilterSheet` on touch; active tint; Clear.
6. The section is highlighted in sidebar, drawer and dock; re-tap at the root scrolls to
   the top; re-tap from a nested screen returns to the root.
7. Fold and unfold the iPhone Duo on the page and with a sheet open.
