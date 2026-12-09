# Step 6 review: kvitno on duckglass (2026-12-09)

Reviewed: `kvitno-glass` at `b5cddfa` (`feat/duckglass`, 14 commits over `826e30e`), against duckglass
`baa11c2`. Read: all of `src/`, `Dockerfile`, `deploy.yml`, `ops/nginx.conf`, compose files, `Taskfile.yml`,
`src-tauri/Cargo.toml`, old `web/app.js`, `web/features/*`, `web/workspace.js` on `main`; viewed the six
`native/` captures and five web captures. Ran in the worktree: `npm run lint` (passes), `npm test` (1 test,
passes), `npx glass doctor` (1 problem: crates are paths). Repacked duckglass HEAD to compare tarball hashes.
Not run: the app, a simulator, `docker build`, the e2e, `tauri build`. Not read line by line: `BulkSheet`,
`RuleSheet`, `DebtSheet`, `OwedSheet`, `CashSheet`, `src/data/domain.ts`, `actions.ts`, Swift/ObjC push code.

Paths under "kvitno" are relative to the worktree; under "duckglass" to this repository.

## kvitno

### Blocker

**K1. `deploy.yml` cannot pass: the repository it clones does not exist.**
`.github/workflows/deploy.yml:41,60` run `git clone --depth 1 https://github.com/duckbugio/duckglass`.
`git ls-remote` on that URL answers "Repository not found"; the local duckglass has no remote and no tag.
Both `quality` and `image` fail at that step, so nothing deploys. `src-tauri/Cargo.toml:23,40`
(`tag = "v0.1.0"`) cannot resolve either.
Fix: publish duckglass (push, tag `v0.1.0`, npm 0.1.0) before this PR, then depend on the registry
versions and delete the clone steps, `.duckglass/`, the `overrides` block and the Taskfile `duckglass`
task. If the PR must go first: clone at a pinned commit (`git fetch --depth 1 origin <sha>`), never the
default branch.

**K2. `npm ci` fails on integrity even once the clone works.**
`package-lock.json:501,573,591` pin sha512 of the local tarballs. Repacking duckglass HEAD gives other
hashes for three of six: glass-config `mZkkbv…` (lock `Zwzk5l…`), glass-ui `enkrl6…` (lock `vs5uNs…`),
glass-shell `MFcSTd…` (lock `1VblQR…`). The packs in `.duckglass/packs` were built from a scratchpad
snapshot (`.cargo/config.toml` points at `/private/tmp/…/dg-snap`), not from HEAD. Any later duckglass
commit breaks it again. Same failure in the `Dockerfile:5` `npm ci`.
Fix: K1 (registry versions). Interim: pin the clone to the commit the lock was made from and add a CI step
that fails with a clear message when `npm pack` hashes differ from the lock.
Consequence for this review: every capture and check of the app was made against a kit older than HEAD.
Rebuild packs from HEAD and recheck before the PR.

**K3. The tabs of "Долги" and "Календарь" are unusable on iPhone.**
`src/sections/debts/DebtsPage.tsx:118-140`, `src/sections/calendar/CalendarPage.tsx:246-262`,
`src/ui/Tabs.tsx`. A `TabList` inside `Toolbar` is covered by the native filter strip
(`native/debts-iphone-light.png`: "Период" sits on "Мне должны"); on phone web the strip is clipped
(`list-detail-sheet/debts-incoming-web-mobile-light.png`: "…ны | Я должен"). No blueprint or template
screen puts tabs in a `Toolbar`; the branch ships it with a `TODO`. These tabs are the app's main
navigation on `main` (`page.tabs`), so this is also a parity loss.
Fix: duckglass D1 (page tabs API), then replace `QueryTabs` with it and delete `src/ui/Tabs.tsx`. Do not
patch in the page.

**K4. 91 of 207 reference PNGs are the template's Billing screens.**
Byte-identical to `templates/app/design/references`. About a dozen more carry template names and are
older template captures (`list-open-duo-*`, `list-closed-duo-*`, `list-macos-dark`, `search-iphone-light`,
`sheet-*-duo-light`, `filter-picker-iphone-light`, `discard-guard-iphone-dark`, `swipe-guard-iphone-light`,
`destination-web-*`). The folder claims iPad, Duo and macOS coverage that does not exist: kvitno has six
native captures (iPhone light/dark list, iPad light/dark list, one sheet, profile), no Duo, no macOS.
Fix: delete every file not produced by `scripts/captures.mjs` or the kvitno simulator runs; list in
`design/references/README.md` what is not captured. Skill rule 10 pairs against the template's references
in the kit, not copies.

### Should fix

**K5. No entity has an items builder; rows have no menu.** `src/sheets/DebtorSheet.tsx:16-53`,
`ContactSheet.tsx:18-52`, `ChargeSheet.tsx:34-53`, `InvoiceSheet.tsx:72-103` each build an inline
`ActionsMenu`; no `RowActionsMenu` anywhere. Fix: `src/sections/*/use<Entity>Actions.tsx` with
`<entity>Items(record, place, run)` for debtor, charge, invoice, contact, product; pass to the row and
the sheet header. Issue-invoice without a terminal: `disabled` with `description`, not left out
(`DebtorSheet.tsx:32`, `DebtsPage.tsx:72`).

**K6. One-item menus.** `ChargeSheet.tsx:39` (Edit only), `InvoiceSheet.tsx:76` (Share only). After K5
the menus grow (Edit, Share, Mark paid, Open payment page); until then `menus.md` "Length" says a
button.

**K7. Rows of buttons in sheets.** `InvoiceSheet.tsx:108-124` (`MarkLines`: a tinted button per line in
a section), `InvoiceSheet.tsx:160-170` and `ChargeSheet.tsx:118-140` (two or three footer buttons,
left-aligned at content width on phone, see `entity-detail-sheet/invoice-web-mobile-light.png`).
Fix: one `SettingsGroup` of action rows after the facts (icon, chevron, each opening `ReceiptDialog` or
the issue sheet); footer keeps the one decision ("Подтвердить оплату счёта"); "Открыть страницу оплаты"
and "Снять отметку" become menu items of K5.

**K8. App CSS patches a kit component.** `src/ui/blocks.module.css:3-10` adds padding to `Card` and a
margin reset to `Text` (`Amounts.tsx:53`, `IOwe.tsx:160`, `ListGroup.tsx:18`). Rule 3. Fix: D3
(`Card` padding / `StatusCards` summary) and D4 (`SectionHeader`), then delete the module.

**K9. Group headings are larger than the page title and repeat the tab.** `src/ui/ListGroup.tsx:18`
(`Text as="h2" variant="subheader-2"` renders about 22 px bold: "Мне должны", "Школа танцев",
"Анна Смирнова" in every list capture). Fix: the kit's section header (D4) at section-name size; drop
"Мне должны" under the tab of the same name (`OwedToMe.tsx:89`).

**K10. Status words in the meta line; two figures in trailing.** `OwedToMe.tsx:42-51`,
`IOwe.tsx:101-106,135-138`, `PaymentsPage.tsx:36-39`, `rows.tsx:77-88`, `InvoiceSheet.tsx:53-62`.
`list-detail-sheet.md` Must not: status word in meta; one key figure. The two-line trailing also
misaligns the title (`calendar-web-light.png`, "Абонемент на месяц"). Fix: meta = facts only (day,
schedule, date); trailing = the amount left; total goes to the sheet.

**K11. "Я должен" nests a record list in a raised card with a primary button per card.**
`IOwe.tsx:147-176,196-205`. Several primary buttons on one page, card inside page surface, empty gap
under a card with no action. Fix: one `RecordList` per supplier (group header = supplier, row = invoice
or line, trailing = amount, primary `Button` "Оплатить" as the row's one next step); an invoice's lines
open in its sheet.

**K12. Settings forms end in a lone full-width button; delete is a danger button.**
`src/sections/profile/SettingsForm.tsx:34-46`, `DeleteAccountPage.tsx:19-21`. `settings-hub.md` Must
not: "tinted danger button under a paragraph", and delete uses `ConfirmDialog` instead of
`ConfirmDeleteModal`. Fix: delete = a `destructive` `SettingsRow` in the group with the consequence as
`hint`, confirmed by `ConfirmDeleteModal` (which needs a password field slot: ask duckglass if absent).
Save on a nested settings page: ask duckglass for the sanctioned footer (D8); do not keep a local one.

**K13. Status as a fact row; empty groups keep their heading.** `ChargeSheet.tsx:88-90` ("Статус" as
text: use the lead with `StatusMark`); `DebtorSheet.tsx:97-99,108-110`, `ContactSheet.tsx:104-106,115-117`
(`Quiet` under a heading: leave the group out).

**K14. `IssueSheet` guard is always on.** `src/sheets/IssueSheet.tsx:183` `dirty` is the constant
`true`: closing an untouched form asks to discard. Fix: compare with the initial values, as
`ProductSheet.tsx:82` does.

**K15. `compose.local-prod.yml:26` mounts `.local-production/index.html` over the Vite `index.html`.**
The bundle's hashed script tags are replaced by the old page: local-prod shows a blank or stale cabinet.
Fix: remove the volume line (the iOS banner is already a build arg).

**K16. `returnTo` loses the query and is not encoded.** `ops/nginx.conf:40`
`return 302 /login?returnTo=$uri;` drops `?invoice=3` (a sheet link, a push target) and `$uri` is the
decoded path. Fix: a `map $request_uri $return_to` with `set_escape_uri`-style encoding, or serve
`index.html` on 401 as well and let `signedOut.redirect` in `src/manifest.ts:61` build the link (it
already encodes). Check that `useReturnTo` accepts only same-origin paths.

**K17. Sign-out has two code paths.** `src/manifest.ts:55` (gate redirects, with `returnTo`) and
`ProfilePage.tsx:96` (explicit `/login`). After K16 a sign-out from the menu returns the next user to
the previous user's screen. Fix: one `signOutAndLeave()` in `src/data/actions.ts` used by both, landing
on `/login` with no `returnTo`.

**K18. Tests: one unit test for 420 lines of money logic.** `src/data/domain.ts`, `periods.ts`,
`rates.ts` have none; `main` had none either, but they were not rewritten then. Fix: vitest for
`debtsForPeriod`, `ruleBalance`, `initialCredits`, `expenseReimbursed`, `invoiceTotals`, `rubleCents`,
`periodFromMonth`, against values taken from `main` on the fixture; a parity test for `ru.ts` keys used
in `t('…')`.

**K19. CI does not run `glass doctor`.** `deploy.yml:44`. Fix: add `npx glass doctor` after lint (with
`--monorepo` only until K1).

### Nit

- `src-tauri/Cargo.toml:4` description "The duckglass starter app".
- `web/welcome.html:28` still forwards `#hash` to `/app#hash`; the new app ignores hashes. Remove.
- `src/login/LoginPage.tsx:181` Enter submits only from the password field; the code field has none.
- `src/sections/profile/ProfilePage.tsx:22` the terminal id left the hub row to dodge D6; restore after D6.
  `native/profile-iphone-light.png` still shows the old overlapping value: recapture.
- `src/ui/share.ts:10,23` branches on `navigator.share` in app code; goes away with D5.
- `src/app/push.ts:3`, `src/data/session.ts:6` import `fire` from `src/ui`: move it to `src/data`.
- `DebtorSheet.tsx` bill rows are titled with the contact's own name; use the invoice purpose.
- `IssueSheet` groups touch (`settings-form-sheet/issue-web-mobile-light.png`: "Строка 1" and "Расчёт"
  titles sit on the previous group). Check against the template's settings layer; kit spacing if equal.
- Status bar of iPhone captures shows "◀ Billing": launch the app directly before capturing.

### Feature parity with `main`

Kept (checked in code): both sections and their tabs, period choice, filters and saved shortcuts with
the old scopes, summaries with CBR rates, debtor, charge, invoice, contact, product, rule, manual debt,
income/expense forms and details, bulk issuing, fee dialog, receipts and mark history, terminal, test
payment, seller, appearance, password, delete account, all four sign-in modes, push bridge names
(`kvitnoRegisterDevice`, `kvitnoOpenPush`, `kvitnoRefreshPush`, badge message), 15 s / 30 s polling,
midnight refresh, pull to refresh.

Changed or lost; the owner should know:

1. Tabs on iPhone (K3).
2. Period: was a tap on the header title opening a period sheet; now a "Период" filter pill.
3. URLs: `#home`, `#incoming`, `#rules/expenses`, `#bill/3` are gone (`/app?tab=…&invoice=3`). Old
   bookmarks and any link in sent mail land on "Долги". Acceptable under "no legacy fallbacks"; say so.
4. `kvitnoOpenPush` no longer saves pending edits first nor refuses while a save runs
   (`main:web/workspace.js:155-170` vs `src/app/push.ts:20-35`): a notification tapped over an open
   dirty form navigates away. Fix: return `false` when `saving` or a sheet guard is active.
5. "Счета" without a terminal: was a setup page with a connect action; now `FeatureState`
   (`invoices-locked-*`). Check it still links to the terminal page.
6. Sign-out was a form POST to `/auth/logout` landing on the server's redirect; now a fetch then `/login`.
7. iOS: requests go through the HTTP plugin's cookie jar, not WKWebView cookies. Existing installs are
   signed out once; a payment page opened in the browser does not share the session. Not verified on a
   device (engineer's own note). Blocks TestFlight, not the web deploy.
8. Not verified by me: bulk issuing, rule edit (reimbursement, "show as income"), cash actuals. The e2e
   (`tests/invoices.mjs`) covers issuing and the public link only.

### Captures against the blueprints

| Device | Seen | Verdict |
| --- | --- | --- |
| iPhone | debts light/dark, debtor sheet, profile | Fails: K3 overlap; D6 overlap on profile; headings K9. Sheet chrome, dock, badge correct |
| iPad | debts light/dark | Chrome correct (sidebar, account, rail, create last). Tabs beside the filter rail read as a second filter; K9 |
| Phone web | incoming, invoice, issue, password | K3 clipped; K7 footer; K11 cards; issue groups touch |
| Desktop web | calendar | Toolbar order correct; K9, K10 |
| Duo, macOS | none of kvitno | Not captured (K4) |
| States | empty, loading, failed for debts; long for calendar; locked for invoices | Filtered-zero and save-error exist in code, no capture; no state captured on a native device |

## duckglass

### Blocker

**D1. No place for page tabs.** `packages/glass-ui/src/page/Toolbar.tsx:36-43`: on a mobile layout the
whole toolbar is one `filterRail` native surface, so any child that is not a registered filter is drawn
under the strip. `components.md:92` tells apps to use `TabList` for "sections of a page" and
`devices.md:29` promises a system segmented control on iPhone, but nothing says where it goes and the
template has no tabbed page.
Fix: `PageTabs` in `@duckbug/glass-ui/page`:
`<PageTabs value items={[{id, title, href}]} aria-label />`, declared as the first child of `Toolbar`.
Desktop and iPad: a `TabList` leading the toolbar, outside the rail's scroll. Phone web: its own row
above the filter strip, full width, never scrolled with it. iPhone: a native segmented control registered
as its own semantic surface (`createNativeSemanticSurface('pageTabs')`), the `filterRail` anchor wrapping
only the remaining children; `useHeaderExtent` includes the row. Selection is a link (`href`, replace).
Add a tabbed page to the template, captures on every device, a row in `chrome.md` "Declared once", and a
lint rule (F1).

**D2. Not released.** No remote, no tag, nothing on npm; every consumer step of `start-app.md` and
kvitno's CI depend on it (K1, K2). Also `scripts/pack.mjs` output is not reproducible across commits by
design, so a lockfile over packs can never be CI-safe: say so in `start-app.md` "Before the release"
(packs are for a local try, never committed to a lock that CI installs).

### Should fix (the reported defects)

| # | Report | Verdict | Fix |
| --- | --- | --- | --- |
| D3 | `Card` has no padding; no summary card | Real gap. `core/core.scss:640-648` has no padding and no prop; `StatusCards` is counters only | `Card` gets `padding?: 'none' \| 'md'` (default `'md'` = `--dg-space-4`) in `core/primitives.tsx:121`; add `SummaryCard` (`title`, `value`, `progress`, `lines`) next to `StatusCards` and name it in `list-detail-sheet.md` region 5. Check every existing `Card` caller for doubled padding |
| D4 | (found here) no titled group for a page list | Real gap: apps hand-build `h2` + total | Export `SectionHeader` use for lists: `RecordList` gets `title` and `aside` props (`components/RecordTable/RecordList.tsx`), drawn at section-name size |
| D5 | No share primitive | Real gap | `share({url, title})` in `@duckbug/glass-ui` beside `copyToClipboard`: native bridge command `share` in the plugin (UIActivityViewController, NSSharingServicePicker), `navigator.share` on the web, clipboard fallback; returns `'shared' \| 'copied' \| 'cancelled'`. `icons.share` already exists |
| D6 | `SettingsRow` long `right` overlaps a wrapped `left` on iPhone | Real defect; confirmed on `native/profile-iphone-light.png`. `settings-form-sheet.md` promises "label up to 60%, value takes the rest with an ellipsis" | In the `SettingsRow` styles (`settings/SettingsSection/SettingsSection.scss`): `left` `flex: 0 1 auto; max-width: 60%`, `right` `flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`. Add a long-value row to the template hub and a capture at the iOS text scale |
| D7 | Native filter strip covers a `TabList` in `Toolbar` | Kit gap and app misuse: see D1 and K3 | D1 |
| D8 | (found here) no footer for a form on a nested settings page | Real gap: `settings-hub.md` region 7 defines the rows, not the submit | Document `Dialog.Footer` as the end of a `SettingsHub` form (or add `SettingsHub footer`), with a template page (change password) |
| D9 | `DatePicker` has no `aria-label` | Real defect. `date-picker/index.tsx:38` uses `placeholder` as the name; the type has no label prop | Add `'aria-label'?: string` and `'aria-labelledby'?: string` to `DatePickerProps`, pass to the `input`; keep `placeholder` as the fallback. Inside `SettingsRow` the row label should name the control without the app: `SettingsRow` sets `aria-labelledby` on its `right` control through context |
| D10 | `glass init` slug strips Cyrillic | Real defect. `packages/glass-config/src/init.ts:10-17`: NFKD then `[^\w\s-]` removes every non-Latin letter; "Квитно!" gives an empty slug and the error "--name is required" | `InitOptions.slug?: string`, CLI `--slug`; validate `/^[a-z][a-z0-9-]*$/`; when `slugOf(name)` is empty throw "the name has no Latin letters: pass --slug". Also rewrite `description` in `Cargo.toml` |
| D11 | `Flex gap` is multiplied by 4 px | Not a defect: `core/primitives.tsx:77` is the spacing scale (`gap={2}` = 8 px), undocumented | One line in `components.md` at "Layout primitives": "`gap` counts 4 px steps; a string is CSS" |
| D12 | The Vite preset overrides `--port` | Real defect. `packages/glass-config/src/vite.ts:109,121`: a plugin `config` result wins over the CLI value, and `strictPort` makes it fatal | `config: (user) => glassConfig(options, user)`; `const port = user.server?.port ?? options.port ?? 5173`; keep `strictPort` and the HMR port derived from it. Test in `vite.test.ts` |
| D13 | `Switch` / `Select` option labels intercept pointer events | Plausible, not verified by me. The only trace is `tests/invoices.mjs:126` `check({force: true})`. Real users are not affected (the label forwards the click); automated checks are | Reproduce in the gallery with Playwright `getByRole('switch').check()` and `getByRole('option').click()`. If it fails: the hidden input covers the control's box (`inset: 0; opacity: 0`) instead of sitting under a decorated sibling. Add both as kit tests |

### Nit

- `ActionsMenu mobileHeader={false}` is required in every sheet (template `InvoiceSheet.tsx:63`, four
  kvitno sheets). The sheet context should set it: default from `SheetContext`.
- `SheetFooter` with two buttons renders left-aligned at content width on phone web
  (`invoice-web-mobile-light.png`); `settings-form-sheet.md` says stacked full width. Check in the gallery.
- `RecordItem` centres the title against a two-line `trailing` while `leading` stays on top
  (`calendar-web-light.png`). Either align all to the first line or document "one line in trailing".

### What in the skill and template let these through

**F1. Nothing stops a non-toolbar child in `Toolbar`.** Rule: "`Toolbar` holds only `PageTabs`,
`Filters`, `SearchField`, `ActionsMenu`, `SettingsButton`, `HelpButton`, `CreateButton`." Check: ESLint
`glass/toolbar-children` in the `app` preset.

**F2. `className` on a kit component passes lint.** Rules 1 and 3 forbid it in prose; `blocks.module.css`
passed `npm run lint` and `doctor`. Check: `glass/no-kit-classname` (no `className` or `style` prop on an
import from `@duckbug/glass-*`), and stylelint over CSS modules flags `padding`/`margin` in a file with
no layout of its own.

**F3. "Stop and ask" has no teeth; `TODO(duckglass)` became a licence to ship.** kvitno's `AGENTS.md`
tells agents to leave a `TODO(duckglass)` and move on; three known-broken screens shipped that way.
Rule in `SKILL.md` "Report back" and `migrating.md`: "A screen with an open kit defect that is visible on
a device is not done. Fix it in duckglass first or leave the screen out." Check: `doctor` lists
`TODO(duckglass)` and fails when one is in a route's page file.

**F4. References can be copied.** Check: `doctor` hashes `design/references/**` against the kit's
template captures shipped in `glass-config` (a manifest of hashes) and fails on a match; `audit.md` says
the app's folder holds only the app's screens.

**F5. One items builder per entity is unchecked.** Check: `doctor` (or lint) flags an `items={[…]}`
array literal on `ActionsMenu` inside `src/sheets/**` or a row file, and a `RecordList` whose entity
sheet has `actions` but whose rows have no menu. `menus.md` Acceptance 1 needs a capture pair in the
report template.

**F6. No blueprint for a list grouped under headings with a summary.** Both kvitno sections are that
shape; the engineer improvised (`ListGroup`, `Stack`, `PaymentSummary`, `OweCard`). Add to
`list-detail-sheet.md`: region 5 `SummaryCard`, region 6 "groups: `RecordList title aside`", and the
Must not "a record list inside a card".

**F7. `src/ui/` exists.** 18 local files, several are components. Rule in `SKILL.md` rule 1: "An app has
no `ui` folder. A composition of kit components used twice lives next to its entity." Check: `doctor`
warns on `src/ui`, `src/components`, `src/shared/ui`.

**F8. The pre-release path is not CI-safe and the skill does not say so** (D2). `start-app.md` "Before
the release": packs for local use only; CI needs a pinned commit or the registry.

**F9. Parity is nobody's step.** `migrating.md` has no inventory step. Add: "Before removing the old UI,
list its routes, actions, URLs and background behaviour in `design/parity.md`; tick each in the report."

**F10. Device coverage is self-declared.** Rule 10 says "every device the change touches"; a migration
touches all. `audit.md`: a migration PR carries one capture per section per device (iPhone, iPad, Duo
open and closed, macOS, web 1280 and 390), light and dark for the list; missing ones are listed as not
checked in the PR body.

## Verdict

Not ready to show as a PR. The architecture is right (manifest, routes, sheets by query parameter, data
layer, no chrome, no platform checks, lint clean, i18n complete, guards present) and feature parity is
close. But the workflow cannot run (K1, K2), the main navigation of both sections is broken on iPhone
(K3), and the references misstate what was checked (K4).

Order: duckglass D2 (publish and tag) and D1 (page tabs), then D3, D4, D6, D9, D10, D12; kvitno K1 to K4
on the released kit; then K5 to K17 in one batch with fresh captures on iPhone, iPad, Duo and macOS.
After that it can go to the owner, with parity items 2, 3, 4 and 7 stated in the PR body and TestFlight
(signing, real login through the HTTP plugin, push delivery) named as not verified.
