# Devices: one composition, six presentations

A page is written once. The shell and the kit present it on each device. This file says
what you get on each and what stays yours.

## What the shell draws

| Device | The shell draws |
| --- | --- |
| macOS | One window titlebar drag region, a resizable sidebar with groups and badges, the account slot, native glass toolbar controls |
| iPhone | The native navigation bar (lead, centred title, trailing actions), the system tab bar of the active group, the docked search, the interactive Back swipe with the real previous screen underneath, the menu drawer, keyboard and safe areas |
| iPad, regular width | Sidebar, one native filter rail, page sheets at form width. Compact width (split view, slide over) falls back to the phone layout |
| iPhone Duo, closed | The phone layout |
| iPhone Duo, half open | iOS picks the lit screen; the app follows it. Nothing of the app's is placed across the hinge |
| iPhone Duo, open | Sidebar; toolbar actions as an icon column in the side bar; the status bar on one side; sheets clear it. Fold and unfold keep route, scroll and the open sheet |
| Web | The same composition in HTML: sidebar; under 768 px header, drawer and dock |

On every device the shell also owns: the route content host, the loading fallback and
error page, the page under a sheet, scroll-to-top taps, scroll restore, background
inertness under overlays, the document and window title.

## The matrix

| | Desktop web | macOS | Phone web | iPhone | iPad regular | iPhone Duo open |
| --- | --- | --- | --- | --- | --- | --- |
| Navigation | Sidebar | Sidebar under the titlebar | Header with Menu or Back, drawer, bottom dock | The same, drawn by UIKit | Sidebar | Sidebar, status bar on one side |
| Toolbar | 40 px controls: filters lead, search and actions trail, create last | The same as native glass controls | Actions move into the header as icons; filters are one scrolling row of 32 px pills | Native header controls, one native filter strip | Native filter rail; search and actions trailing | Toolbar actions stand in the side bar as an icon column |
| Search | Trailing field | Trailing field | A circle beside the dock that opens over the keyboard | Native search tab and field | Trailing | Trailing |
| Page views (`PageTabs`) | Leading the toolbar | The same | A full-width row above the filter strip | System segmented control on that row, above the native filter strip | Leading, beside the filter rail | As iPad |
| Tabs, segments elsewhere | `TabList`, pills | Glass tab strip | The same, scrolling | System segmented control, glass tab strip | As iPhone | As iPhone |
| Dialogs | Centred | Centred | Bottom sheet, actions stacked | UIKit page sheet: detents, grabber, system dimming | Page sheet; short forms at the 540 pt form width | Sheet clears the side status bar |
| Record sheet | Layer at the bottom of the page; `wide` content is a centred 880 px column, `compact` a centred card | As desktop | Large sheet | Large detent | Page sheet | Sheet clear of the side bar |
| Menus | Anchored popup | Anchored popup | System-style menu for actions, sheet for choices | System menu at its button; context menu on long press | As iPhone | As iPhone |
| Row actions | "…" on hover and focus | "…" | Long press | Native context menu with the row lifted | Long press; "…" with a pointer | Long press |
| Gutters | 20 px | 20 px | 12 px (≤480), 16 px | The same plus safe areas | 16 to 20 px | The same plus the side inset |
| Text | `Text` variants | `Text` variants | iOS text styles | iOS styles with Dynamic Type | As iPhone | As iPhone |
| Targets | 32 to 40 px | 32 to 40 px | 44 pt | 44 pt, 48 pt bar buttons | 44 pt | 48 pt bar buttons, 12 pt apart |

You get every cell for free by composing the page as `components.md` says. A cell that
looks wrong is a kit defect (rule 3), not something to fix in the page.

## Rules that hold everywhere

- **The shell owns safe areas, keyboard and dock clearance** and adds each once, inside
  the scroll owner. A page never adds safe-area padding, a `100vw` width, a keyboard
  offset or a bottom padding for the tab bar. Lint: `glass/no-chrome-styles`, stylelint
  `glass/no-safe-area-env`, `glass/no-viewport-arithmetic`, `glass/no-position-fixed`,
  `glass/no-kit-tokens` (reads of `--dg-safe-*`).
- **Width, not device.** The only layout questions an app may ask are
  `useLayoutMedia()` (is this the compact layout) and `useTabletLayout()` (a wide touch
  layout). Never a user agent, `navigator.platform`, a Tauri global, `matchMedia` on
  pointer or width, or `innerWidth < 768`. And ask only for the app's own content (two
  columns of cards or one); layout the kit owns is not asked about at all.
- **`100vw` is wrong on purpose.** On the open foldable the status bar stands on one
  side; the viewport is wider than the page. Width comes from the container.
- **One scroll owner per region.** A list scrolls under a stationary toolbar. Only
  boards and filter strips scroll sideways. A page never adds a second scroller.
- **Hover is an enhancement.** Hover styles live in `@media (hover: hover)`; anything
  revealed on hover is always visible on touch, or the first tap is lost.
- **Lists on a phone run edge to edge**; text and separators stay in the gutter. On the
  open foldable a full-bleed list becomes a card. The list components do this.
- **Long text** ellipsizes or wraps and never slides under a control: the text gets
  `min-width: 0`, the control `flex: none`. Check every label with a long value.
- **Targets** are 44 pt on touch. A text control's tap area reaches 44 pt around its words.
- **No fixed height around text**; sizes in plain `px` or `--dg-type-*`, so Dynamic Type
  scales them (`theming.md`).
- **Native controls keep their DOM anchor** (`native.md`): never hide, clip or transform
  the web control "because the native one is shown".

## Per device: what to check

| Device | Check |
| --- | --- |
| Web 1280 | Sidebar order and highlight; toolbar order; the sheet over the page; hover and focus |
| Web 390 | Header with one lead (Menu or Back), dock, drawer, the search circle, bottom sheet; nothing under the dock |
| macOS | One titlebar, traffic lights clear of content, sidebar resize and collapse (Cmd/Ctrl+B), glass toolbar controls |
| iPhone | UIKit bar and tab bar; Back swipe reveals the parent; page sheet with a grabber; the long press lifts the row; keyboard does not cover the focused field |
| iPad | Portrait, landscape and a narrow split (falls back to the phone layout); the filter rail; form sheets at form width |
| iPhone Duo | Closed, half open, open; fold and unfold with a sheet open: route, scroll and the sheet survive; nothing under the side status bar |

A change that touches navigation, a header, a toolbar or a sheet is checked on all of
them. A change inside page content: web 1280 and 390 in both themes plus the iPhone
simulator at least. How to start and capture each: `environment.md`.

## Must not

- A platform branch in a page; a component "for mobile" beside one "for desktop".
- Own safe-area, keyboard or dock arithmetic; a header offset variable.
- A fixed toolbar or floating button placed by page CSS.
- A second navigation (a local tab bar of sections, a drawer of the page's own).
- A layout that is only correct at the two widths it was looked at: resize through 320,
  480, 768 and 1280.
