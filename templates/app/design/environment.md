# Environment

How to start each platform so that what you look at is the real thing, and how to tell
that it is. A broken native presentation is first a launch problem: check the command
against this file before changing code or blaming the kit. What must be true on each
platform, and why, is in the `duckglass` skill (`references/environment.md`); this file
holds this app's exact commands.

Every command below is the template's (`package.json`); an app made from
it keeps them.

## Web

| Need | Command | Open |
| --- | --- | --- |
| The app with mock data (the default for captures) | `npm run dev` | `http://localhost:5173` |
| A state of a section | the same | `?scenario=loading\|empty\|filtered\|error\|no-access\|locked\|long\|save-error`, kept for the tab's session; `?scenario=` returns to the normal data (`src/mock/scenario.ts`) |
| The production build (what a release serves) | `npm run build && npm run preview` | `http://localhost:4173` |
| Theme and language | the same | No URL switch. Theme: the device's (`prefers-color-scheme`) unless `localStorage['dg.appearance.theme']` is `light` or `dark`. Language: the browser's among `en`, `ru` (fallback `en`) |

Viewports to capture: 1280 and 390 always; 320, 480, 768 and 769 when the layout class
changes there.

**How to tell it is running correctly**: sidebar at 1280; header, dock and drawer at
390; a clean console.

**A cold phone load on `npm run dev` shows a spinner for seconds**: Vite serves hundreds
of unbundled modules. The production build does not (checked 2026-12-08 at 390 with
`npm run preview`: seven chunks loaded by 0.35 s on localhost, the header with them, the
rows after the mock's 350 ms delay, no spinner). Judge load time on the build, never on
the dev server.

## macOS

| Need | Command |
| --- | --- |
| The app in the Tauri shell | `npm run macos` (`tauri dev` on port 5173) |
| A debug bundle | `npm run macos:build`: `src-tauri/target/debug/bundle/macos/Billing.app` |
| A capture | The window id of `Billing` from `CGWindowListCopyWindowInfo` (the `swift -e` line in the skill's `references/environment.md`), then `screencapture -x -o -l<window id> <file>`; the terminal needs Screen Recording permission. Bring the window to the front first: an inactive window draws its controls dimmed and create without the accent. Verified for `list-macos-dark` |
| The theme | The app follows the system appearance or Settings → Preferences → Appearance. The ad-hoc signed debug bundle refuses a debugger, so storage cannot be set from outside |

**How to tell it is running correctly**: one 32 px titlebar band with the traffic lights
and "Billing · Invoices" above the sidebar and the page; the toolbar's search, "…",
settings and create are glass buttons, create in the accent; the sidebar resizes and
collapses.

## iPhone, iPad and iPhone Duo simulators

| Need | Command |
| --- | --- |
| iPhone | `npm run ios:sim` ("iPhone 17") |
| iPad | `npm run ios:sim -- --device "iPad Pro 13-inch (M5)"` |
| iPhone Duo | `npm run ios:sim -- --device "iPhone Duo"`; the iOS Simulator tool's `set_posture` `closed`, `half_open` (`angle`, default 130) or `open`, read back with `posture` |
| A state on a device | `VITE_SCENARIO=empty npm run ios:sim` |
| Reinstall the last build | `npm run ios:sim -- --no-build` |
| A capture | iPhone, iPad: `xcrun simctl io <udid> screenshot <file>`. iPhone Duo: the simulator tool's `screenshot`, which captures the lit display (closed 466×678 points, open 951×669); `simctl io … --display=2` hangs |

`ios:sim` builds `dist` into the app with the native-shell environment
(`TAURI_ENV_PLATFORM=ios`); there is no dev server, so a change needs another run.
`npx tauri ios dev` is the live-reload alternative on one device. A dev server started
by hand serves the plain web build into the simulator and nothing native is drawn.

**How to tell it is running correctly** (check before looking at your screen):

1. The tab bar and the navigation bar are drawn by UIKit: glass material and system
   blur over scrolling content, not flat HTML.
2. A dialog opens as a UIKit page sheet with a grabber and system dimming.
3. A long press on a list row lifts a preview of the row with a system menu.

If any of the three fails, the launch is wrong or `npx glass doctor` has a finding.

iPad: portrait, landscape and a narrow split. iPhone Duo: closed, half open, open, and
fold with a sheet open.

## Checks

| Check | Command |
| --- | --- |
| Lint: types, ESLint `app` guards and stylelint | `npm run lint` (`tsc -p tsconfig.json && eslint . && stylelint index.html`) |
| Types | `npx tsc --noEmit` |
| Unit tests and locale parity | `npm test` (`vitest run`) |
| Project health | `npx glass doctor` |
| This config | `node <duckscreen>/tools/validate.mjs --project design` |
| Static scan of a section | `node <duckscreen>/tools/scan.mjs --project design --section <id>` |

## Never

- Judge a native screen from a browser tab, or from a simulator fed by a plain dev
  server.
- Edit files while a simulator session that matters is signed in through an
  auto-reloading dev server: the reload can sign it out.
- Boot, erase or install on "all booted" simulators; name one by UDID or exact name.
- Point a build at a production backend to try a destructive flow.
- Change signing, capabilities, the iOS project or the `wry` patch to make a screen
  look right.
- Commit captures that show real personal data.

## CRUD

Where the CRUD pass of duckscreen (`references/crud.md`) may run. The actions of each
section and their production verdict are in the section's `crud` block of
`sections.json`.

| Environment | May write | Only on | Never |
| --- | --- | --- | --- |
| Mock data, a local backend | everything, including failure paths | anything | |
| A shared or production backend | actions marked `safe` | entities the agent created, named `duckscreen-test …` | existing data; invitations, emails, payments, notifications to other people; device permissions in a simulator |

Clean up every test entity at the end and list each one created and deleted in the
report.
