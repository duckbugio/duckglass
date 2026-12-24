# Native glass: what a screen author must know

The kit components present themselves as native Liquid Glass controls on iOS, iPadOS
and macOS 26 and later, through the `tauri-plugin-native-glass` plugin. This file is
where the line is: what is native, what you may assume, and what you never touch.

## The one rule

**An app never calls the plugin or its SDK.** `@duckbugio/glass-ui` and
`@duckbugio/glass-shell` own every call. App code does not import
`@duckbugio/glass-native`, `@tauri-apps/api/window`, `/webview`, `/webviewWindow` or
`@duckbugio/glass-ui/platform` (lint: `glass/no-chrome-imports`), and does not `invoke` a
`native-glass` command. `@duckbugio/glass-ui/native` exists for kit authors; an app that
seems to need it has found a kit gap. Report it; do not bridge it in a page.

## What is native

| Piece | Native presentation (26+) | Elsewhere |
| --- | --- | --- |
| Navigation bar (lead, title, trailing actions) on iPhone | UIKit bar with glass buttons | HTML header |
| Tab bar and docked search on iPhone | System tab bar with our artwork | HTML dock |
| Filter strip (iPhone), filter rail (iPad) | One native strip | HTML pills |
| Toolbar controls on macOS and iPad (`SearchField`, `CreateButton`, `ActionsMenu`, `SettingsButton`) | Glass controls | HTML controls |
| A growing text field over the keyboard on iPhone (`useNativeTextArea`, `useNativeKeyboardKeeper` from `@duckbugio/glass-ui/native`) | `UITextView` on Liquid Glass that rides the keyboard with the controls beside it | Your own `<textarea>` |
| Record sheets, `Dialog`, `FilterSheet` on iOS and iPadOS | UIKit page sheet: detents, grabber, system dimming | Bottom sheet or centred dialog |
| Action menus (`presentation="actions"`), the row long press | System menu; context menu with a lifted row | Anchored popup; the kit's sheet |
| `Button native`, `SheetTabs`, segmented controls | System control | HTML control |
| `DatePicker`, native pickers behind `Select` | The platform's picker | The kit's popup |
| Window titlebar on macOS | One drag region the width of the window: the traffic lights and the app · section · page title. The sidebar below it is the HTML sidebar; there is no native sidebar material yet | No titlebar band |

Older systems, a pinch-zoomed page and every browser get the HTML presentation of the
same component. You write one composition; you do not choose.

## How it works, in four facts

1. **A native control keeps its DOM anchor.** The web control stays mounted for layout,
   fallback, focus and tests; the native control is drawn over its box. Icon, label,
   tint and disabled state come from that DOM control. So: never hide, clip, scale,
   rotate or `display: none` a kit control "because the native one shows"; never render
   a second copy; never swap them per frame.
2. **Acknowledgement.** A control becomes native only after the native side confirms it
   drew it. Until then, and whenever it cannot (an unsupported system, a clipped
   anchor, a missing capability), the HTML control is what the user sees and uses. Both
   presentations are always correct; exactly one is interactive.
3. **Blocked and dimmed.** When an overlay opens, the kit's overlay stack makes the
   layers beneath inert: native controls under a sheet or menu are blocked for input
   and accessibility and dimmed by the system backdrop. While the drawer is revealed or
   Back is swiped they stay rendered but inert. You get this only if every overlay goes
   through the kit (`Dialog`, sheets, `Popup`, `DropdownMenu`, `Tooltip`): a hand-made
   portal sits under native controls and cannot block them.
4. **A native sheet is another document.** Its content renders into its own web view.
   `instanceof HTMLElement` is false there: use `isElement`, `isHTMLTag`, `isSvg` from
   `@duckbugio/glass-ui` (lint: `glass/no-dom-instanceof`). Do not reach for `document`
   or `window` globals from sheet content; use refs and the kit's hooks. Theme and
   accent are copied into it by the kit.

## Consequences for a page

- **Native siblings sit above web content.** Anything you absolutely position near the
  header, the toolbar or the dock will be covered by native controls. Do not position
  there; register through the kit.
- **No clipping or transform on ancestors of kit chrome.** `overflow: hidden`, a
  `transform`, `filter`, `contain` or `opacity` transition on a wrapper of `Toolbar`,
  `Filters`, a header action or a sheet can disable the native control (its anchor
  reads as clipped) while the web looks correct. Wrappers of pages are plain blocks.
- **No CSS animation of a surface that carries native anchors** (`performance.md`).
- **Parts of one native group keep one order.** Declare toolbar items in a stable
  order and mount them unconditionally (disabled, not absent), or bar buttons swap
  after Back. Check: open the page, go back, open it again.
- **Icons**: the native control draws the artwork of the `GlassIcon` you passed; the SF
  Symbol is the fallback (`icons.md`). Prominent native buttons use the accent.
- **Tooltips** on a control with a native anchor are the kit's job; do not add `title=`.
- **Scrolling content under a native bar** fades by the kit's scroll area. Use
  `ScrollArea`; a local scroller gets a hard edge.
- **Haptics** fire from kit controls. An app may call `hapticSelection`,
  `hapticImpact`, `hapticNotification` from `@duckbugio/glass-ui/haptics` for its own
  content gestures; they are a no-op without the plugin.

## When native looks broken

In this order:

1. **The launch.** A dev server started without the native-shell environment serves the
   plain web build into the simulator: no UIKit bar, no tab bar, flat sheets. Check the
   three signs in `environment.md` before anything else.
2. **`npx glass doctor`**: capability missing, version mismatch between the packages
   and the crate, an unpatched `wry`, a project setting off (`start-app.md`).
3. **The page**: a clipping or transformed ancestor, a hand-made portal, an unstable
   registration, a `position: fixed` element near chrome, a second scroller.
4. **The system**: below 26, or Reduce Transparency on (solid surfaces are correct).
5. Only then a **kit or plugin defect**: report it to duckglass with the device, OS, a
   capture of web and native side by side, and the smallest page that shows it. Do not
   work around it in the page, and do not edit plugin or bridge code as a side effect
   of a screen.

## What not to touch

| Never in an app | Why |
| --- | --- |
| A copy of the plugin, its SDK, `crates/wry` or kit styles | They drift from the source at once; versions are checked at startup |
| The `[patch.crates-io]` `wry` lines, the pinned Tauri version | Without the patch a live presentation aborts the process |
| `titleBarStyle`, window transparency, `UIRequiresFullScreen`, the web view's opacity | The shell's drag region, glass material, split view and the foldable depend on them |
| Tauri window or web view APIs for chrome (size, position, theme, background) | The shell syncs them |
| A second web view or window for "a sheet" | Sheets are the kit's |
| Native code for a control that the kit has | Ask for the kit to grow it |

## Acceptance on a native shell

1. The three signs of a native launch hold.
2. Each touched screen: bar buttons, tab bar, filter strip and sheets are system
   drawn; each acts once per tap (no double action, no dead control).
3. Open a sheet and a menu: controls beneath are dimmed and do not react.
4. Go back and forward three times: bar buttons keep their order and do not flicker.
5. Reduce Transparency, the largest text size, dark theme: still correct.
6. Fold and unfold the iPhone Duo with a sheet open.

Seen native while building the template (`templates/app/design/references/`):

| Device | Verified |
| --- | --- |
| iPhone 17 | Tab bar (accent selection, badge), header title with subtitle and the trailing glass group, filter strip and native filter sheet (a checkmark on the chosen rows, nothing on the others), search circle expanding to a field over the keyboard and marked while a query applies, context menu on a row (disabled items with descriptions, Delete last), the sheet's "…" menu, the record page sheet with its footer, the unsaved-changes prompt from the close button and from a swipe, the settings layer and hub, a cold start without a flash; light and dark |
| iPad Pro 13-inch (M5) | Sidebar with badge and plan footer; toolbar with facets, search, "…", settings and create, in glass. From captures only: not driven by taps |
| iPhone Duo | Closed: tabs and header in the vertical strip beside the page. Open: the header's search, "…", settings and create in the trailing vertical bar, clear of the battery ring; rail sidebar and toolbar. The invoice sheet kept open across open, half open and closed; light and dark |
| macOS | Dark, from a capture of the debug bundle: one 32 px titlebar band with the traffic lights and the window title above the sidebar and the page; the toolbar's search, "…", settings and create as glass buttons, create in the accent; the sidebar is the HTML one on a solid surface. Recaptured from the current build, in the background. Not seen: a pointer drag of the titlebar (the band is `data-tauri-drag-region`), the light theme, the record sheet, settings, the desktop heading of a settings destination and sign-in: each needs a click in the app |

Not yet verified on any device: the accent tint in pickers, alerts and a window opened
after the tint was set; the back-swipe underlay; tab takeover between section roots;
taps on iPad. The template recorded no control that falls back to HTML by design.
