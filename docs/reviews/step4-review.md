# Step 4 review: the template app and the skill (2026-12-08)

Reviewed at `89b9e4e`. Read: `templates/app/**`, `packages/glass-config/src/{doctor,eslint,stylelint}`,
`skills/duckglass/**`, root `design/**`, all 33 captures in `templates/app/design/references/**`.
Probed the `app` lint preset with a kvitno-style page and stylesheet (outside the repo), ran
`duckscreen validate` on both `design/` folders. Not run: the app itself, any simulator, macOS.

Paths are relative to the repository root. "Kit" means the fix belongs in `packages/*` or the
plugin, not in the template.

## Blocker

**B1. A degit'ed template fails its own lint on every file.**
`templates/app/package.json` has no `"prettier"` key; in the monorepo Prettier walks up to the
root `package.json:24`. Outside it Prettier falls back to defaults and `prettier/prettier`
rejects every file (checked: `src/manifest.ts` copied out gives a `Replace` error per line).
Fix: add `"prettier": "@duckbug/glass-config/prettier"` to `templates/app/package.json`; add a CI
job that copies `templates/app` to a temp folder outside the workspace, installs and runs
`npm run lint && npm test && npx glass doctor`.

**B2. No stylesheet of an app is linted.**
`templates/app/package.json:11` runs `stylelint index.html` only. A `src/app.scss` with
`position: fixed`, `100vw`, `calc(80px + env(safe-area-inset-top))` and a hex colour is rejected
by the preset when linted (checked by stdin) but `npm run lint` never sees it. This is the exact
kvitno failure and the gate is open.
Fix: `"lint": "tsc -p tsconfig.json && eslint . && stylelint \"src/**/*.{css,scss}\" index.html --allow-empty-input"`.
Same line in `skills/duckglass/references/start-app.md:202`.

**B3. The list page has no `PageContent`; the phone reference shows the result.**
`templates/app/src/sections/invoices/InvoicesPage.tsx:146-148` puts the list straight into
`ScrollArea`. The blueprint (`list-detail-sheet.md:32`), `SKILL.md:97`, `chrome.md:8`,
`components.md:32` and `audit.md:23` all say `ScrollArea` → `PageContent`, and
`PageFrame.scss:131` is what pulls content out by `--dg-page-inset`. In the captures the list
is an inset, square-cornered slab on `list-iphone-*` and `list-web-mobile-*` (blueprint: "edge
to edge; text and separators in the gutter") and has a doubled inset on `list-closed-duo-*`
(card starts at about 40 pt, the filter strip at 20 pt).
Fix: wrap `<InvoiceListRegion …/>` in `<PageContent>`; recapture every `list-*`, `filtered-*`,
`search-*` file; if the closed Duo still doubles the inset, that is a shell defect from
`a291c86` to fix there.

**B4. The path from `degit` to a running app is not written and cannot be completed.**
- `templates/app/src-tauri/Cargo.toml:23,36` are path dependencies into the monorepo; the
  release form is a comment. `SKILL.md:78-85` and `start-app.md:49-57` ("Make it yours") never
  say to switch them.
- `@duckbug/glass-*` 0.1.0 is not on npm and there is no `v0.1.0` tag, while `migrating.md:70-71`
  forbids a linked checkout or tarball.
- "Make it yours" lists two of the places the name lives. Also needed: `mainBinaryName` and the
  window `title` in `tauri.conf.json:4,17`, `<title>` and `<noscript>` in `index.html`,
  `app.name` in every locale, `name` in `package.json`, `[package] name` / `[lib] name` in
  `Cargo.toml`, the Xcode project name (`scripts/ios-sim.mjs:29` hard-codes `glass-app`).
Fix: (1) the template's `Cargo.toml` carries the git-tag lines; the monorepo overrides them to
paths from a root-level Cargo config or a CI step that is not part of the template folder (verify
that a config `[patch]` composes with the manifest's `[patch.crates-io]`; if not, a
`glass init` rewrite is the fallback). (2) Add `glass init --name <Name> --id <bundle.id>` to
`glass-config` that rewrites every place above, and make Recipe 1 step 2 that one command.
(3) Publish 0.1.0 and tag before step 6. (4) `ios-sim.mjs` reads the project name from
`gen/apple/project.yml`.

**B5. A new app carries no agent entry point and half a `design/`.**
- The template has no `AGENTS.md`; `SKILL.md:84` asks the agent to write the line that tells
  agents to use the skill. kvitno failed on exactly this file.
- Nothing says how the skill reaches the app (no install command anywhere in the skill, README
  or template).
- `templates/app/design/` holds `screen.config.json`, `sections.json` and captures only. The
  files the skill sends the agent to are in the root `design/` and are not degit'ed:
  `design/environment.md` (`SKILL.md:82`, `references/environment.md:4-5` "the template ships
  it filled in"), `README.md`, `decisions.md`, `anti-patterns.md`, `blueprints/`, `scan.json`
  (named by `screen.config.json` and `audit.md` gate 4), `references/README.md`.
Fix: see ruling 5 (one `design/`, inside the template). Ship `templates/app/AGENTS.md` with the
line from `SKILL.md:84` plus the three gates (`npm run lint`, `npm test`, `npx glass doctor`).
Add the install line to Recipe 1 and the template README (for example
`npx degit duckbugio/duckglass/skills/duckglass#v0.1.0 .claude/skills/duckglass`) and a doctor
check `skill` (S1).

**B6. Template screens contradict their own blueprints.** A fresh agent is told "follow the
blueprint, the reference can be wrong" (`blueprints/README.md:93-96`) and then pairs its capture
with a reference that fails the acceptance list. Each item is a template fix unless marked.

| Where | Blueprint says | Template does | Fix |
| --- | --- | --- | --- |
| `InvoicesPage.tsx:98-102` | Row is a real link, `{...sheet.link(id)}`, `active` while its sheet is open (`list-detail-sheet.md:45-47`, `lists-and-rows.md:58-59`, `SKILL.md:100`) | `RecordList onOpen={sheet.open}`: no `href`, no modifier click, no active row | Kit: `RecordList` takes `rowLink?: (item) => SpaLinkProps` and `activeId?: string`; template passes `sheet.link` and `sheet.id`. `components.md:71` and `lists-and-rows.md:25` then name both props |
| `useInvoiceActions.tsx:39-86` | The sheet menu adds Refresh, last in group 1 (`entity-detail-sheet.md:32,60,124`, `menus.md:42,61`) | No Refresh anywhere | `place === 'sheet'` adds `{id: 'refresh', icon: icons.refresh, action: run.refresh}` calling `reloadInvoices`; extend `invoiceItems.test.ts` |
| `InvoiceSheet.tsx:37-38,59` | "Only what the header does not say"; "a fact on screen twice" is a Must not | Customer is the subtitle and the first fact | Subtitle becomes the amount and state (`$120 · Due`) or drop the Customer fact |
| `InvoiceSheet.tsx:63-65` | Lead: state in its tone from the entity's map; "a status as a line of text" is a Must not | `SheetFact` "Status: Due" in plain text | Lead with `InvoiceStatusMark` + the status word in its tone; remove the fact. If a status fact is acceptable, say so in the blueprint instead |
| `InvoiceSheet.tsx:49-54` | "A row that repeats a menu item runs that item of the one builder" | Footer "Mark paid" calls `markPaid` itself | Run the builder's `markPaid` item (`items.find`), or export the `run` map from `useInvoiceActions` |
| `InvoiceSheet.tsx:43-48` | Edit variant: Save and Cancel in `SheetFooter`; save failure is an `Alert`; `Button loading` | One "Save note", no pending state, no failure path, result ignored | Add Cancel (resets the note), `loading` while `updateInvoice` runs, `Alert` on rejection |
| `NewInvoiceDialog.tsx:21-26` | "The dialog stays until the request ends; a failure is an `Alert`; values stay" (`short-form-dialog.md:60-61`) | Closes and clears before `createInvoice` resolves; no `loading`, no `Alert` | Use the blueprint's own snippet (lines 29-42) verbatim; delete the excuse at `short-form-dialog.md:52-54`. Add `?scenario=save-error` to `mock/scenario.ts` so every mutation can fail once |
| `InvoiceSettingsPage.tsx` + shell | "An editor is a nested step: Back on the left, close on the right, its own title" (`settings-form-sheet.md:42`, acceptance 1) | Nested page keeps "Invoice settings" and has no Back (engineer's open list) | Kit, see ruling 8e |
| `LoginPage.tsx` | Form of `TextInput`s, `Button loading`, `Alert` on failure; `useNavigation` | One button, `useNavigate` | Ruling 1; add email and password fields, a failing mock sign-in and `signedOut.usePending` |
| `en.ts:19` | Create button "Create invoice", dialog "New invoice" with "Create" (`list-detail-sheet.md:90-91`) | One key, "New invoice", for button, empty-state action and dialog title | `invoices.create: 'Create invoice'`, new `invoices.newTitle: 'New invoice'`; or change the blueprint line to the template's wording. Pick one |

## Should fix

### Template

**S1. `glass doctor` passes a kvitno-style app.** `packages/glass-config/src/doctor.ts`:
- `:62-78` `versions` passes with "one version: none" when the app lists no `@duckbug/glass-*`
  package at all (a vendored bundle). Fix: fail unless `glass-shell`, `glass-ui`, `glass-icons`,
  `glass-intl` are in `dependencies` and `glass-config` in `devDependencies`; fail when
  `@duckbug/glass-native` is listed directly.
- `:131` any `wry` with no `source` passes as "the patched crate", and the plugin crate's source
  is never looked at: a plugin and wry copied into the app (kvitno's `ios/native-glass`) pass.
  Fix: both `wry` and `tauri-plugin-native-glass` must resolve to
  `git+https://github.com/duckbugio/duckglass`; a path passes only with `--monorepo` (the
  template's own script inside this repository).
- `:228-240` `index-html` reads `class` attributes only. Fix: also fail on any `<style>`,
  `<link rel="stylesheet">`, inline `style=`, more than one `<script>`, any child of `<body>`
  other than `#root`, `<noscript>` and the module script, any child of `#root`, and a viewport
  meta without `viewport-fit=cover`.
- Missing checks, each one line of the kvitno analysis:
  `foreign-ui` (`@gravity-ui/*`, `lucide-react`, `@mui/*`, `antd`, `@radix-ui/*`, `@headlessui/*`
  in `package.json`); `entry` (the script of `index.html` calls `createGlassApp`, and
  `tauri.conf.json` `frontendDist` is the Vite `dist`); `vite` (`vite.config.*` uses `glass()`
  and has no `resolve.alias`); `lint-config` (`eslint.config.js` spreads `app` from
  `@duckbug/glass-config/eslint` with ignores limited to `dist`, `src-tauri`, `scripts`;
  `stylelint.config.*` extends the preset; the `lint` script covers `src/**/*.{css,scss}`; no
  `eslint-disable` or `stylelint-disable` in `src`); `copies` (no directory or file outside
  `node_modules` named `*native-glass*`, `*glass-sdk*`, `vendor*.js`, and no stylesheet in the
  app that defines a `.dg-` or `.g-` selector); `skill` (`AGENTS.md` names the `duckglass`
  skill and the installed skill's version equals the packages'); `ios-window` (no transparent
  window or web view in `tauri.conf.json`).
- `:115` `capability` passes when `native-glass:default` sits in a capability limited to one
  platform or to another window. Fix: require it in a capability with no `platforms` (or one
  per platform) whose `windows` include the main label.

**S2. The `app` ESLint preset lets hand-built chrome through.** A page made of `<header>`,
`<nav style={{position: 'sticky', bottom: 0, height: 64}}>`, `<span onClick>`, `paddingBottom: 96`,
`zIndex: 9999`, `borderRadius: 13`, hard-coded English text, `useNavigate` and `<Link>` from
`react-router`, and `window.location.href = …` produced no guard error for any of those (it
caught `position: fixed`, `100vw`, `env()`, hex, `role="tab"`). Add to
`packages/glass-config/src/eslint`:
- `glass/no-router-navigation`: ban the named imports `useNavigate`, `Link`, `NavLink`,
  `Navigate`, `redirect` from `react-router*` in `app`; `useParams`, `useSearchParams`,
  `useLocation` stay allowed. This makes `SKILL.md:70-72` enforceable.
- `glass/no-navigation-handlers`: also assignments to `location.href` / `window.location` and
  calls of `location.assign|replace`.
- `glass/no-raw-controls`: also `onClick` (and `onKeyDown`) on an intrinsic element, raw `<a>`,
  and the landmark and heading elements `header`, `nav`, `footer`, `aside`, `main`, `h1`-`h6`.
- `glass/no-inline-style`: no `style` prop on an intrinsic element in app code (custom
  properties from `--dg-fill-*` excepted). Covers bottom paddings, radii, z-index, sticky bars.
- `glass/no-literal-strings`: JSX text and string literals in `title`, `label`, `placeholder`,
  `description`, `text`, `aria-label` outside tests and `mock/`. Rule 9 has no guard today.
- Stylelint: `glass/no-raw-radius` (`border-radius` only from `--dg-radius-*`) and
  `glass/no-chrome-offsets` (declaring a custom property that is then used in `top`, `bottom`,
  `padding-block`, `margin-block` of a `position: sticky|absolute` rule; `z-index` literals above
  1). These are the "96 px for the tab bar" and "`--app-header-lift`" rows of
  `migrating.md:22,24`, which name no guard.

**S3. Row and sheet menus draw different icons** (`menus/row-menu-iphone-*` vs
`menus/sheet-menu-iphone-*`: Copy link, Delete, Mark paid). The long-press context menu draws
SF Symbols, the button menu our artwork. This fails `list-detail-sheet.md` acceptance 2 and
`entity-detail-sheet.md` acceptance 3 on the reference itself. Kit: the context-menu path
passes the rasterised artwork like the button-menu path; add a contract test that both paths
receive the same image for one `GlassIcon`. See ruling 8f.

**S4. Dark native captures show defects that are now "the reference".**
- Every dark iPhone and iPad capture has a light grey band fading down from the status bar
  (`list-iphone-dark`, `destination-iphone-dark`, `drawer-iphone-dark`, `list-ipad-dark`).
  Probable cause: the window and web view background is the static light
  `backgroundColor: "#ecf1f2"` (`tauri.conf.json:28`) on iOS, visible through the top scroll-edge
  fade. Kit/plugin: the iOS window and web view use the dynamic `LaunchBackground` colour;
  doctor checks it.
- "Mark paid" (`record-iphone-dark`, `sheet-menu-iphone-dark`) and the drawer badge
  (`drawer-iphone-dark`) run green to blue: the fixed blue stop is still in the dark gradient
  (or the captures predate the `--dg-accent-tone` fix). Fix or recapture; add dark to the
  `glass-ui` test that guards the accent mix.
- `discard-guard-iphone-dark`, `swipe-guard-iphone-light`: the sheet's footer button glows
  through the confirmation as coloured blobs; `filter-picker-iphone-light`: the dock's red badge
  and avatar show through the picker's bottom. Kit: a bottom sheet or dialog hides (or fully
  covers) the footer and dock beneath it.
- The same two guard captures: "Details" is cut hard by the header, no fade (`sheets.md`
  acceptance "fades under the header").

**S5. Other capture findings.**
- `list-web-mobile-{light,dark}`: the filter pills sit under the header fade at roughly half
  contrast and read as disabled; the title is centred while the iPhone's leads. Kit: the web
  phone fade ends above the strip; decide one title alignment for phone layouts.
- `list-open-duo-*`, `sheet-*-duo-*`: the collapsed rail shows a lone "B". `manifest.ts:13`:
  set `app.mark` (the type has it); the rail shows the mark or nothing, never a letter (kit).
- Dates: the list shows `Dec 5 at 11:37`, the sheet `December 5, 2026 at 11:37 AM`
  (`record-iphone-dark`) next to `yesterday at 16:03` (`sheet-closed-duo-light`): two hour
  cycles in one field. Kit (`glass-intl/date`): `humanDateTime` uses one hour cycle in every form.
- `hub-iphone-*`: group title "WORKSPACE" in capitals, sheet sections ("Details", "Note") in
  sentence case. Kit: one casing (sentence case, per `copy.md`).
- `destination-iphone-dark`: the first group sits about 6 px under the header; the hub leaves
  16. Kit: nested settings page top clearance.
- The due mark is the accent green and the paid mark is grey, so "green" reads as "needs
  payment"; the sidebar badge is accent green on the web and system red on iPhone. Template:
  pick an accent that is not a semantic hue (the kit blue or a violet) or map `due` to
  `warning`. Kit: one badge colour rule across web and native.
- `search-keyboard-iphone-light` is the only iPhone capture with the Dynamic Island drawn;
  recapture with the same tool as the rest.

**S6. Every row mounts its own delete dialog.** `useInvoiceActions.tsx:97,112-125` keeps state
and a `ConfirmDeleteModal` per `InvoiceRow` (`InvoiceRow.tsx:29`), against "one dialog shared by
every entry point" and "not rebuilt inside every row" (`menus.md`). Fix: one
`InvoiceActionsProvider` at the page (and in the sheet) owns the dialog and exposes
`requestDelete(invoice)`; the hook returns items only. Then `menus.md:37` shows the template's
real signature instead of `useInvoiceActionItems(invoice, {refresh, only})`.

**S7. Mutations have no failure or feedback model.** `data.ts:72-97` is optimistic with no
rollback; `useInvoiceActions.tsx:105-107` "Send reminder" and "Download PDF" do nothing and say
nothing; "Mark all paid" (`InvoicesPage.tsx:139`) changes many records with no confirmation.
Fix: rollback plus a danger toast on rejection (`states.md:94`), a success toast for Send
reminder and Copy link (results the screen does not show), a `ConfirmDialog` for Mark all paid,
and `sections.json` `crud.failures` naming `?scenario=save-error`.

**S8. Settings is not a usable model.**
- `SettingsDetailPage.tsx:17-27` renders the same two rows for Profile, Notifications and
  Billing details; "Language" is static text.
- No language or appearance setting exists (`design/environment.md`: "No URL switch"), so every
  app will invent both. Fix: Profile = name and email fields with Save; a "Preferences" page
  with Language (`Select` row over `intl.languages`) and Appearance (system/light/dark rows with
  `pressed`), both from kit APIs.
- `SettingsHubPage.tsx:16` repeats the account identity that `AccountPage.tsx:14` owns
  (blueprint region 3: identity only where the hub is about that person). Remove it from the hub.
- "Ada Lovelace" and the email are literals in `manifest.ts:39-40`, `SettingsHubPage.tsx:16`,
  `AccountPage.tsx:14`. One `useUser()` in `mock/session.ts`.
- Hub rows have no icons and `SettingsRow` has no icon prop (`settings-hub.md:31-34`), so each
  app will hand-build `left`. Kit: `SettingsRow icon={GlassIcon}`; the template uses it.

**S9. Missing references for states and whole blueprints.** No capture exists for: loading,
empty, filtered zero, failed, no access, locked (the scenarios exist); the "New invoice" dialog;
sign-in; anything on macOS; the record sheet, settings and menus on web and iPad. The template
has no paginated list (`InfiniteListFooter`, a blueprint region and state) and no sheet opened
from a sheet (`entity-detail-sheet.md` regions 8, acceptance 9). Fix: capture the listed states
at web 1280 and 390 and iPhone, both themes, before step 6; add a second page to the mock list;
add one action row (for example "History") that opens its own sheet.

**S10. Smaller template defects.**
- `format.ts:5` hard-codes `$`. Use `formatNumber(amount, undefined, {style: 'currency', currency})`.
- `locales.test.ts` re-implements parity; `SKILL.md:102`, `start-app.md:195`, `copy.md:20`
  say `checkParity` from `@duckbug/glass-intl/testing`. Use it (it also checks parameters).
- `InvoiceSheet.tsx:71-76`: the `TextArea` has no accessible name. Pass
  `aria-label={t('invoice.note')}` or have `SheetSection` label its control (kit).
- `invoiceStatus.tsx:20`: the status words are reachable only by tooltip (hover and focus);
  on touch the row never says the state in words. Keep the mark, and state the status in the
  sheet lead (B6).
- `useInvoiceFacets.ts:16-18`: filters live in `useState`; `lists-and-rows.md` says "filters
  and scope live in the URL", the blueprint says "URL or page state". Pick one; if URL, use
  `useSearchParamsHref`.
- `manifest.ts:13` `name: 'Billing'` and `en.ts:5` `'app.name'` are two sources. `LoginPage`
  should read `useManifest().app.name`.
- `LoginPage.tsx:22`: `returnTo` is navigated to unchecked. Kit: `useReturnTo()` in
  `glass-shell` that accepts same-origin paths only.
- Shell string "Your changes in this sheet are not saved." (`glass-shell/src/locales/en.ts:9`):
  drop "in this sheet". The guard dialog shows both a close button and "Keep editing"; drop the
  close button on a confirmation.

### Skill and `design/`

**S11. Pointers that do not resolve for a consumer.** Every reference path is
`templates/app/...`, and captures are `templates/app/design/references/...`; in an app made from
the template they are `src/...` and `design/references/...`, and in an app that only installs
the skill (kvitno) they do not exist. Fix: one sentence in `SKILL.md` and
`blueprints/README.md:24`: "Paths are the template's; in an app made from it drop the
`templates/app/` prefix. If the app has removed the sample section, read it at
`https://github.com/duckbugio/duckglass/tree/v<version>/templates/app`." State in
`start-app.md:57` that `design/references/` stays when the sample sections are deleted.

**S12. Snippets taken from the old example.** `shell.md:132` and `:121-126` (a `SettingsRow` as
an invoice row, `invoice.titleWithId`), `filters.md:5,14-17`, `menus.md:37`,
`start-app.md:43` (`theme: {accent: '#2f6fed'}` inline; the template imports `theme.json`),
`start-app.md:185` (ignores `dist/**` only; the template ignores `src-tauri/**` and
`scripts/**` too). Replace each with the template's lines.

**S13. Rules with no home.** Add: where app-own styles may live and what they may contain (one
`.scss` per section, layout only, tokens only) or "an app has no stylesheet" if that is the
rule; how to add a locale (file, `intl.languages`, parity test); how to add an app icon
(`defineIcon`) with the `screen.config.json` prefix `src/icons` that the template does not
have; what to do when the task needs data the mock does not model (replace `mock/api.ts`, keep
`data.ts` hooks).

**S14. `SKILL.md` Recipe 2 step 7** lists five states; the template and `states.md` have a sixth
(locked feature, `FeatureState`) and the scenario list has `long`. Name all and point at
`?scenario=`.

## Nit

- `SKILL.md:8` "duckglass 0.1": doctor cannot compare a prose version. Put `version: 0.1.0` in
  the front matter.
- `templates/app/README.md` "Every list has five states" then lists seven scenarios.
- `routes.tsx:31`: `` t(`invoiceSettings.${params.page}`) `` builds keys dynamically; parity
  tools cannot see them. A map from id to key.
- `InvoicesPage.tsx:60`: the no-access `EmptyState` and `InvoiceSheet.tsx:103` rely on the
  context icon; say so in a comment or pass it.
- `data.ts:57` `useInvoice` is unused.
- `screen.config.json` `inventory.overlays` lists `Drawer`, `Popup`, `DetailSheet`, which the
  template never uses; harmless.
- `design/references/README.md` repeats the naming paragraph twice (lines 7-9 and 35-37).
- Avatar fill for the only persona is red, beside a red badge; choose a neutral default (kit).
- Filter picker rows use checkboxes on iPhone; the system idiom is a checkmark. Owner's call.

## Rulings

1. **Login navigation.** The blueprint is right about the hook, wrong about "actions are
   links" for this button. Signing in is a mutation followed by a move: `onClick` stays, the move
   is `useNavigation().navigate(returnTo, {replace: true})` from `@duckbug/glass-ui`. Fix
   `LoginPage.tsx:4,14,22`; narrow `standalone-page.md:39` to "the next step of a result state
   is a link (`Button href`); a submit is a button"; add the lint rule (S2) so `react-router`'s
   `useNavigate` cannot come back; add `useReturnTo()` (S10).
2. **Prettier and stylelint.** `start-app.md` is right, the template is wrong. Both are
   blockers (B1, B2). Fix the template's `package.json`, then correct `start-app.md:202`.
3. **Standalone canvas.** Code and doc should both say "the shell's canvas". The sign-in page
   is the first screen after the launch screen and the pre-painted splash, which are
   `--dg-shell-canvas`; `StandalonePage` paints `--dg-canvas` and `GlassLayout.tsx:230` removes
   the shell canvas class, so a signed-out cold start swaps colour twice (launch to login, login
   to app). Fix in the kit: `_standalone.scss` uses `var(--dg-shell-canvas)` and
   `useShellCanvas` stays on for standalone routes. Then `standalone-page.md:22` reads "no
   sidebar, header, dock or drawer; the shell's canvas". Capture `/login` cold, both themes.
4. **`examples/billing`.** Do not delete: fifteen `glass-shell` tests and the demo import it.
   Move it to `packages/glass-shell/test/fixtures/billing` (it is a fixture: English literals,
   `SettingsRow` list rows, `$`), update `glass-shell/README.md:33`, and remove every mention
   from the skill: `SKILL.md:12-15`, `shell.md:4`, `filters.md:5`, `components.md:5`,
   `blueprints/README.md:96-100`. The skill names one model, the template.
5. **Which `design/`.** One: the template's, complete. Move the root `design/*` into
   `templates/app/design/` (README, `sections.json` with path fixtures, `scan.json`,
   `environment.md`, `decisions.md`, `anti-patterns.md`, `vocabulary.md`, `components.md`,
   `blueprints/`, `references/README.md`), delete the template's divergent `sections.json`, set
   `repoRoot` so `duckscreen validate` passes from the app root with no `--root`, and run that in
   the degit CI job (B1). The root keeps no `design/`. Query-string scenarios go in `notes`;
   `fixture` is `src/mock/scenario.ts`.
6. **"to check" vs "captured".** Keep `to check`; the README's own definition (seen in the
   current build by a person) is the right bar and several files fail it (B3, S3, S4, S5). Add a
   `commit` column, and set `ready` per row only after the recapture that follows the fixes. A
   row that shows a known defect is `defect` with the finding's id, so nobody pairs against it.
7. **`icons.mjs` and `icon: icons.<name>`.** Fix duckscreen, not the template. The tool reads
   `iconStart: <Icon data={X}/>` and capitalised imports only. Add to `tools/icons.mjs`: a
   config `icons.itemIconForm: 'value'` that matches `icon\s*:\s*([\w$.]+)`, and
   `icons.namespaces: ['icons', 'FILTER_ICONS']` so `icons.copy` counts as a use of `copy`. In
   `screen.config.json` widen `itemBuilders` to `^(\w+Items|use\w+Actions)$` so `invoiceItems`
   matches. No rename in the template.
8. **Engineer's open list.**
   a. *macOS never seen*: blocks declaring step 4 done (its own "done when" names macOS), does
      not block starting step 6 on iOS and web. Someone with screen-recording permission captures
      `list`, `record sheet`, `settings layer`, `login` in both themes and checks titlebar drag,
      traffic-light clearance, sidebar glass and tint.
   b. *iPad taps unverified*: must be done before step 6. One pass: row tap, row "…", sheet
      close, filter rail, sidebar toggle, split view at one third.
   c. *Duo open, battery ring over "New invoice"*: kit defect, not "system-drawn": the system
      draws the ring, the shell places the button under it. The shell keeps the toolbar's
      trailing group clear of the status cluster in the open posture (extra top clearance or a
      trailing inset from the device profile, the way the closed posture clears the side bar).
      Should fix; until then the two `list-open-duo-*` rows are `defect`.
   d. *Duo dark clock*: not visible in the captures (the clock is white in both dark Duo
      files). Reproduce with the app theme forced dark on a light system; if it reproduces, the
      plugin sets `overrideUserInterfaceStyle` on the window from the theme. Nit until reproduced.
   e. *Settings layer header on nested pages*: the blueprint is right, DuckBug's behaviour is
      the defect. Kit: inside a settings layer a route below the entry shows its own `title` and
      a leading Back that returns within the layer; close stays trailing. The template's route
      already supplies the title (`routes.tsx:28-33`). Must be fixed before step 6: kvitno's
      settings will be built on it.
   f. *Copy link icon differs*: S3. Kit, should fix before step 6.
   g. *Cold phone load on the web dev server shows a spinner for seconds*: dev only (unbundled
      modules); acceptable if the production build does not. Verify with `npm run build &&
      npm run preview` at 390 and write the result into `design/environment.md`. If the built
      app also spins, the lazy route chunk for the home section is preloaded by the shell.

## Verdict

Step 6 cannot start yet. The template is a sound skeleton (manifest, routes, one items builder,
scenarios, guards, the native project), but today a degit'ed copy fails lint, lints no
stylesheet, cannot build its Rust side, ships no agent entry point and half its `design/`, and
its main reference screen contradicts the blueprint it illustrates. Start step 6 after:
B1-B6; S1 (at least `versions`, crate sources, `index-html`, `foreign-ui`, `copies`, `skill`);
S2 (`no-router-navigation`, `no-inline-style`, `onClick` on intrinsic elements); S3; the dark
defects of S4; rulings 3, 4, 5, 8b and 8e; then one recapture of every reference with the
missing states of S9 on web and iPhone. S6-S8, S10-S14, the nits and macOS can run in parallel
with step 6, as long as each lands before the kvitno screen that would copy it.

## Resolution (2026-12-08)

Each finding with its commit, or why it is still open. Captures and their status:
`templates/app/design/references/README.md`.

### Blocker

- **B1.** Resolved: d80be23 (the template carries the Prettier config), 25c8e1a (CI copies
  the template outside the workspace and runs doctor, lint, tests, build, `cargo check
  --locked` and `duckscreen validate`).
- **B2.** Resolved: d80be23 (`lint` runs stylelint on `src/**/*.{css,scss}`); `start-app.md`
  matches.
- **B3.** Resolved: 5cc7052 (`PageContent`), 11b9482 (the phone list bleeds to the frame
  once, so the closed Duo has one inset); `list-*` recaptured. `filtered-iphone-light` and
  `search-*` are from the old build and stay `to check`.
- **B4.** Resolved (1, 2, 4): a086b7e and 0559c89 (release crate lines; `glass init --name
  --id` renames package, Cargo, Cargo.lock, bundle id, window, `index.html` and locales;
  `ios-sim.mjs` reads `project.yml`), ff2101d. Open (3): publishing 0.1.0 and the tag was
  outside this pass (no push or publish). The degit test passed on the pre-publish path; the
  published path cannot run until then.
- **B5.** Resolved: 99fb517 (`AGENTS.md`, the skill install step, `glass init` in Recipe 1),
  947538e (one `design/`, the template's).
- **B6.** Resolved: 6150177 (rows are links with the open one marked), e21b216 (Refresh in
  the sheet menu, no repeated fact, status lead in its tone, the footer runs the builder's
  item, the edit variant with Cancel, `loading` and `Alert`, the dialog per its blueprint,
  "Create invoice" and "New invoice"), e9f4271 (sign-in form), dde57a1 and 9955e7f (the
  nested settings step).

### Should fix

- **S1.** Resolved: be20e22 (`versions`, `crates`, `index-html`, `foreign-ui`, `entry`,
  `vite`, `lint-config`, `copies`, `skill`, `ios-window`, `capability`).
- **S2.** Resolved: a83770b (`no-router-navigation`, `no-navigation-handlers`,
  `no-raw-controls`, `no-inline-style`, `no-literal-strings`; stylelint `no-raw-radius`,
  `no-chrome-offsets`).
- **S3.** Resolved: 75010db, with a contract test; `row-menu-iphone-*` and
  `sheet-menu-iphone-*` recaptured with the same artwork.
- **S4.** Resolved: 352cc07 (no grey band in dark), b0d66e2 (a short sheet's glass covers
  the footer and dock), the dark "Mark paid" gradient is green (`record-iphone-dark`,
  `sheet-menu-iphone-dark`), 0488222 (a sheet's scroll area fades under its header). The two
  guard captures were retaken on d3a22b2 (`ready`).
- **S5.** Resolved: 83543c9 (chips clear of the fade, a crowded title leads), 6abcefd and
  71aaafe (the mark, never a letter), 9780f64 (one 24-hour clock), fe2f21a (sentence case),
  6927b27 (one clearance), e0bfa5d, ffb8999, b4849ba (due in the warning hue; the badge is
  the accent everywhere). `search-keyboard-iphone-light` retaken on 80a49a6 (`ready`).
- **S6.** Resolved: e21b216 (`InvoiceActionsProvider` owns one delete dialog).
- **S7.** Resolved: e21b216 (rollback and a danger toast, success toasts, Mark all paid
  confirms, `?scenario=save-error`).
- **S8.** Resolved: e9f4271 (Profile fields, Preferences with Language and Appearance,
  `useUser`, no identity on the hub), fe2f21a (`SettingsRow icon`).
- **S9.** Resolved for web 1280 and 390 and iPhone: the state captures, "New invoice",
  sign-in, record sheet, settings and menus (6b8e18d); a paginated list and a History sheet
  opened from the sheet (e21b216). Open: macOS beyond the dark list, iPad settings, a cold
  sign-in on iPhone and macOS (rows `to capture`).
- **S10.** Resolved: e21b216 (currency format, `checkParity`, the note's accessible name,
  filters in the URL, the app name from the manifest), 18ff7b1 (`useReturnTo`), 3bd97eb
  (the guard's copy, no close button on a confirmation).
- **S11-S14.** Resolved: 839ac57.

### Nit

- `version: 0.1.0` in the front matter, the README's states, the route-title map, the
  context-icon comment, `useInvoice` (now used by the sheet): resolved in 839ac57, e21b216.
- `design/references/README.md` naming paragraph: resolved, 6b8e18d.
- `inventory.overlays`: left; harmless, as the review says.
- Avatar fill: deferred. The palette is shared with DuckBug's avatars; with badges now the
  accent the red badge clash is gone.
- Filter picker checkmarks on iPhone: the owner chose the platform's checkmark on the chosen
  rows: 0315978 (native picker), 80a49a6 (`FilterSheet`).

### Rulings

1. Done: e9f4271, a83770b, 18ff7b1; `standalone-page.md` narrowed.
2. Done: d80be23.
3. Done: 8fea7ad. Captured on the web; a cold sign-in on iPhone and macOS is not captured.
4. Done: 868346e.
5. Done: 947538e.
6. Done: 6b8e18d (a `commit` column; `ready`, `defect (<id>)`, `to check`, `to capture`).
7. Done: duckscreen 0a10e1c (`itemIconForm`, `namespaces`), 1bee7f0 (`itemBuilders`).
8. a. Partly: 875c49b. The dark list is captured from the window in front: one titlebar
      band with the traffic lights and the title, glass toolbar controls, create in the
      accent. There is no native sidebar material (the surface table claimed one; corrected).
      Not seen: a pointer drag of the titlebar (interrupted, the user was at the machine),
      the light theme, record sheet, settings, sign-in.
   b. Done except split view at one third: row tap, row "…", sheet close, filter rail and
      sidebar toggle respond (slowly, under host load).
   c. Done: d3a22b2. The app ran UIKit's legacy lifecycle: the tracked `Info.plist` had no
      scene manifest, so the open posture kept a horizontal status bar. With the manifest the
      header's controls sit in the trailing vertical bar, clear of the ring; `glass doctor`
      checks the plist (`ios-info-plist`).
   d. Not reproduced: with the app forced dark on a light system the clock is white once the
      fold settles; it is dark only in a mid-fold frame. Stays a nit.
   e. Done for phone and native sheets: dde57a1, 9955e7f. The desktop: 685e96f, a child screen of the
      shell gets Back to its parent and its title; seen on web 1280, not on macOS.
   f. Done: 75010db.
   g. Done: 462947c; the built app at 390 shows rows after the mock's delay with no spinner
      (`design/environment.md`).
