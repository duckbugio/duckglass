# Environment: start and capture every platform

A broken native presentation is first a launch problem. Check the launch against this
file before changing code or blaming the kit. The app's own `design/environment.md`
holds its exact commands (the template ships it filled in); this file says what must be
true on each platform.

## Platforms

| Platform | Start | What you are looking at |
| --- | --- | --- |
| Web | TODO(step4): the template's web dev task and port | The HTML presentation: desktop at 1280, phone layout under 768 |
| macOS | TODO(step4): the template's macOS dev task | The AppKit shell: one titlebar, glass sidebar and toolbar controls |
| iPhone simulator | TODO(step4): the template's iPhone task and the simulator name it uses | UIKit bar, tab bar, page sheets |
| iPad simulator | TODO(step4): the template's iPad task | Sidebar, filter rail, form-width sheets |
| iPhone Duo simulator | TODO(step4): the template's iPhone Duo task | The foldable: closed, half open, open |

Read the task in the template's task file before the first use in a session; the file
is the source and this table names it.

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

TODO(step4): the exact variables the template's tasks set, the ports, and whether a
proxy stands in front of Vite for a cold simulator load.

## How to tell a native launch is right

Check these three before looking at your screen:

1. The bottom tab bar and the navigation bar are drawn by UIKit: glass material, system
   blur over scrolling content, not flat HTML.
2. A dialog opens as a UIKit page sheet with a grabber and system dimming.
3. A long press on a list row lifts a preview of the row with a system menu.

On macOS: one titlebar with the traffic lights over the sidebar, glass toolbar
controls, the sidebar resizes and collapses.

If any fails, the launch is wrong (or `npx glass doctor` has a finding). Fix that; do
not touch the page.

## Capturing

| Platform | Capture |
| --- | --- |
| Web | 1280×800 and 390×844, light and dark. With duckscreen: `capture.mjs --url <url> --out <dir>` |
| iPhone, iPad simulator | `xcrun simctl io <udid> screenshot <file>`; UDIDs from `xcrun simctl list devices booted` |
| iPhone Duo | Two displays: capture the lit one. TODO(step4): the display ids for closed and open on the simulator runtime the template targets, and the command that moves the hinge |
| macOS | A window capture of the app. TODO(step4): the template's capture command |

- Viewports: 1280 and 390 always; 320, 480, 768 and 769 when the layout class changes
  there.
- Theme and language: TODO(step4): the template's switches (`?theme=`, `&lang=` or the
  in-app setting) and its scenario switch for states.
- Name a simulator by UDID or exact name; a partial name can match another booted one.
- iPad: portrait, landscape and a narrow split. iPhone Duo: closed, half open, open,
  and fold with a sheet open.
- Put a capture next to its reference at the same device, theme and state (duckscreen
  `pair.mjs --target <png> --reference <png> --out <png>`). The references are the
  template's own screens in `design/references/`.

TODO(step4): the reference file names in `templates/app/design/references` (per
blueprint, device and theme) once the template is captured.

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
| Lint (ESLint with the `app` guards) | TODO(step4): template task; underneath `eslint .` |
| Styles | `stylelint "src/**/*.scss" index.html` |
| Types | `tsc --noEmit` |
| Unit tests, locale parity | TODO(step4): template task |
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
