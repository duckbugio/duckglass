# Environment

How to start each platform so that what you look at is the real thing, and how to tell
that it is. A broken native presentation is first a launch problem: check the command
against this file before changing code or blaming the kit. What must be true on each
platform, and why, is in the `duckglass` skill (`references/environment.md`); this file
holds this app's exact commands.

TODO(step4): every command below comes from `templates/app` once it runs on each
device; until then the cells say what belongs in them.

## Web

| Need | Command | Open |
| --- | --- | --- |
| The app with mock data (the default for captures) | TODO(step4): web dev task | TODO(step4): URL and port |
| A state of a section | the same | TODO(step4): scenario switch (`loading`, `empty`, `filtered`, `error`, `no-access`, `long`) |
| Theme and language | the same | TODO(step4): theme and language switches |

Viewports to capture: 1280 and 390 always; 320, 480, 768 and 769 when the layout class
changes there.

**How to tell it is running correctly**: sidebar at 1280; header, dock and drawer at
390; a clean console.

## macOS

| Need | Command |
| --- | --- |
| The app in the Tauri shell | TODO(step4): macOS dev task |
| A capture | TODO(step4): capture command |

**How to tell it is running correctly**: one titlebar with the traffic lights over the
sidebar; glass toolbar controls; the sidebar resizes and collapses.

## iPhone, iPad and iPhone Duo simulators

| Need | Command |
| --- | --- |
| iPhone | TODO(step4): task and simulator name |
| iPad | TODO(step4): task and simulator name |
| iPhone Duo | TODO(step4): task and simulator name; how to set closed, half open, open |
| A capture | `xcrun simctl io <udid> screenshot <file>`; TODO(step4): the display to capture on the iPhone Duo closed and open |

Start the app only through these tasks: they run the dev server with the native-shell
environment. A dev server started by hand serves the plain web build into the
simulator and nothing native is drawn.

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
| Lint: ESLint `app` guards and stylelint | `npm run lint` (TODO(step4): confirm the task name) |
| Types | `npx tsc --noEmit` |
| Unit tests and locale parity | `npm test` (TODO(step4): confirm) |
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
