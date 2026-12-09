# Environment: start and capture every platform

A broken native presentation is first a launch problem. Check the launch against this
file before changing code or blaming the kit. The app's own `design/environment.md`
holds its exact commands (the template ships it filled in); this file says what must be
true on each platform.

## Platforms

| Platform | Start | What you are looking at |
| --- | --- | --- |
| Web | `npm run dev`: `http://localhost:5173` | The HTML presentation: desktop at 1280, phone layout under 768 |
| macOS | `npm run macos` (`tauri dev` on port 5173); `npm run macos:build` for a debug bundle at `src-tauri/target/debug/bundle/macos/Billing.app` | The AppKit shell: one titlebar, glass toolbar controls; the sidebar is HTML |
| iPhone simulator | `npm run ios:sim` (simulator "iPhone 17") | UIKit bar, tab bar, page sheets |
| iPad simulator | `npm run ios:sim -- --device "iPad Pro 13-inch (M5)"` | Sidebar, filter rail, form-width sheets |
| iPhone Duo simulator | `npm run ios:sim -- --device "iPhone Duo"` | The foldable: closed, half open, open |

`ios:sim` (`scripts/ios-sim.mjs`) boots the named simulator if needed, builds the app
with `tauri ios build --target aarch64-sim --debug --archive-only`, installs
`src-tauri/gen/apple/build/glass-app_iOS.xcarchive/Products/Applications/Billing.app` and
launches `io.duckbug.glass.template`. `--device` takes a name or a UDID; `--no-build`
reinstalls the last build. Read the scripts in `package.json` before the first use in a
session; the file is the source and this table names it.

## The native-shell environment

The web code learns that it runs inside the native shell **when the dev server
starts**. Tauri sets `TAURI_ENV_PLATFORM` (and `TAURI_ENV_DEBUG`) for the dev server it
launches. A dev server started by hand without them serves the plain web build into
the simulator: no UIKit navigation bar, no tab bar, flat sheets and menus, glass that
looks broken.

- Start the app through the template's tasks, which run the dev server with the right
  environment. Do not point a simulator at a server started with a bare `npm run dev`.
- **Restarting the server means restarting it the same way.** If a plain dev server
  replaced it, stop it and start it through the task before judging anything.
- A browser tab on the dev server is the web fallback. It is not a native test, at any
  width.

In the template: `npm run macos` runs `tauri dev`, which starts `npm run dev` with
`TAURI_ENV_PLATFORM` set and loads `http://localhost:5173` (`build.devUrl`; the
`glass()` preset fixes the port with `strictPort`). `npm run ios:sim` starts no dev
server: `tauri ios build` runs `npm run build` with `TAURI_ENV_PLATFORM=ios` and bundles
`dist` into the app, so what you see is what ships, and a code change needs another
`ios:sim`. `npx tauri ios dev` is the live-reload alternative on one device (Tauri sets
`TAURI_DEV_HOST`; the preset serves on it with HMR on port 5174). No proxy stands in
front of Vite.

## How to tell a native launch is right

Check these three before looking at your screen:

1. The bottom tab bar and the navigation bar are drawn by UIKit: glass material, system
   blur over scrolling content, not flat HTML.
2. A dialog opens as a UIKit page sheet with a grabber and system dimming.
3. A long press on a list row lifts a preview of the row with a system menu.

On macOS: one titlebar with the traffic lights over the sidebar, glass toolbar
controls, the sidebar resizes and collapses.

On iOS: `npx glass doctor` reports `ios-info-plist` when the tracked `Info.plist` has no
scene manifest. Such a build runs UIKit's legacy lifecycle, and on the open iPhone Duo
the status bar stays horizontal over the header instead of the vertical bar beside it.

If any fails, the launch is wrong (or `npx glass doctor` has a finding). Fix that; do
not touch the page.

## Capturing

| Platform | Capture |
| --- | --- |
| Web | 1280×800 and 390×844, light and dark. With duckscreen: `capture.mjs --url <url> --out <dir>` |
| iPhone, iPad simulator | `xcrun simctl io <udid> screenshot <file>`; UDIDs from `xcrun simctl list devices booted` |
| iPhone Duo | Two displays: capture the lit one with the iOS Simulator tool's `screenshot`, which follows it. Move the hinge with the tool's `set_posture`: `closed`, `half_open` (`angle`, default 130) or `open`; `posture` reads back the state, angle and lit screen. Closed is 466×678 points, open 951×669. Do not use `xcrun simctl io <udid> screenshot --display=2`: it hangs |
| macOS | The window id from `swift -e 'import CoreGraphics; let l = CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? []; for w in l where (w["kCGWindowOwnerName"] as? String) == "Billing" { print(w["kCGWindowNumber"]!) }'`, then `screencapture -x -o -l<window id> <file>`; the terminal needs Screen Recording permission. It captures a window in the background, launched with `open -g`. Reaching a screen past the first takes a click in the app (computer-use access to Billing) |

- Viewports: 1280 and 390 always; 320, 480, 768 and 769 when the layout class changes
  there.
- Theme: no URL switch. The app follows the device (`prefers-color-scheme`; duckscreen
  `capture.mjs` emulates it per theme) unless `localStorage['dg.appearance.theme']` is
  `light` or `dark`. On a simulator: Settings → Display, or the simulator tool's
  `set_appearance`.
- Language: no URL switch. The app starts in the browser's language among its
  languages (`navigator.language`, fallback `en`): set the browser or simulator locale.
- States: `?scenario=loading|empty|filtered|error|no-access|locked|long`, kept for the
  tab's session (`?scenario=` returns to the normal data); a native build bakes one in
  with `VITE_SCENARIO=empty npm run ios:sim` (`src/mock/scenario.ts`).
- Name a simulator by UDID or exact name; a partial name can match another booted one.
- iPad: portrait, landscape and a narrow split. iPhone Duo: closed, half open, open,
  and fold with a sheet open.
- Put a capture next to its reference at the same device, theme and state (duckscreen
  `pair.mjs --target <png> --reference <png> --out <png>`). The references are the
  template's own screens in duckglass's `templates/app/design/references/` (at the tag the
  app installs); the app's `design/references/` holds the app's captures.

The references are named `<blueprint>/<screen>-<device>-<theme>.png`, devices `web`
(1280), `web-mobile` (390), `macos`, `iphone`, `ipad`, `open-duo`, `half-open-duo`,
`closed-duo`; for example `list-detail-sheet/list-closed-duo-dark.png`. Name your
captures the same way. Captured so far:

| Blueprint | Files |
| --- | --- |
| list-detail-sheet | `list-web-{light,dark}`, `list-web-mobile-{light,dark}`, `list-iphone-{light,dark}`, `list-ipad-{light,dark}`, `list-open-duo-{light,dark}`, `list-closed-duo-{light,dark}`, `filtered-iphone-light`, `search-iphone-light`, `search-keyboard-iphone-light`, `sheet-open-duo-light`, `sheet-half-open-duo-light`, `sheet-closed-duo-light` |
| entity-detail-sheet | `record-iphone-{light,dark}`, `discard-guard-iphone-dark`, `swipe-guard-iphone-light` |
| settings-form-sheet | `settings-layer-iphone-{light,dark}` |
| settings-hub | `hub-iphone-{light,dark}`, `destination-iphone-dark` |
| menus | `row-menu-iphone-{light,dark}`, `sheet-menu-iphone-{light,dark}`, `filter-picker-iphone-light` |
| chrome-navigation | `drawer-iphone-dark` |

Not captured yet: macOS beyond the dark list; short-form-dialog; standalone-page; the list's
loading, empty and failed states; filters on iPad.

## Data for looking

- Look at screens with synthetic data: the template's mock data layer and its
  scenarios. Every state of a section is reachable there.
- Against a real backend: navigate and open only, unless the entities are ones you
  created for the test (named with the project's test prefix) and you clean them up.
  No invitations, emails, payments or notifications to other people.
- Ask which backend a build talks to; never guess, and never point a build at
  production to try a destructive flow.

## Checks

| Check | Command |
| --- | --- |
| Lint (ESLint with the `app` guards) | `npm run lint`: `tsc -p tsconfig.json && eslint . && stylelint "src/**/*.{css,scss}" index.html --allow-empty-input` |
| Styles | part of `npm run lint`: every `src/**/*.{css,scss}` and `index.html` |
| Types | `tsc --noEmit` |
| Unit tests, locale parity | `npm test` (`vitest run`) |
| Project health | `npx glass doctor` |
| duckscreen config | `node <duckscreen>/tools/validate.mjs --project design` |
| Static scan | `node <duckscreen>/tools/scan.mjs --project design --section <id>` |

## Never

- Judge a native screen from a browser, or from a simulator fed by a plain dev server.
- Edit files while a device or simulator is signed in through an auto-reloading dev
  server and the session matters: the reload can sign it out. Finish looking, then edit.
- Sign in or out, or change data, on an account that is not a test account.
- Boot, erase or install on "all booted" simulators: other work may be using them.
- Change bundle signing, capabilities or the iOS project to make a screen look right.
- Commit captures that show real personal data.
