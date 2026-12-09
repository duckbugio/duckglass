# Audit: before saying "done", and checking an existing screen

One checklist for both. Building: run it on what you changed. Auditing: run it on the
whole section, every screen a user reaches from it. With duckscreen installed, this is
the content of its four passes for a duckglass app; its tools do the searching.

## 0. Gates (run, do not read)

| Gate | Command | Must |
| --- | --- | --- |
| Guards | the app's lint task (ESLint `app` preset, stylelint) | Pass with no waiver. `eslint-disable` is banned; a `duckscreen-allow` comment needs a reason |
| Types and tests | `tsc --noEmit`, unit tests, the locale parity test | Pass |
| Project | `npx glass doctor` | Pass: one version of packages and crate, capability, patched `wry`, project settings, clean `index.html`, no local UI folder, no `TODO(duckglass)` in a route's page, no template capture in `design/references`; its `row-menus` line lists rows without a menu to review |
| Scan | `design/scan.json` rules over the section | Every hit fixed or explained |

A guard that fails is fixed in the code. A guard that seems wrong is a question to
duckglass, not a local override of the preset.

## 1. Composition

1. The section is in the manifest once; its routes carry `manifest.route(...)`; no
   other list of sections exists in the app.
2. The page is `Page` → `Toolbar` → `ScrollArea` → `PageContent`. One scroll owner.
   Nothing fixed. Toolbar order: filters, search, actions, settings, create.
3. The screen matches its blueprint's region table; a record is a sheet over its list;
   every sheet is `defineSheet`, listed on its route.
4. Routes are plain objects (no `lazy`, `loader`); nested routes have `parent`; no
   hook in a `title`; hooks only in `use*` manifest fields.

## 2. Kit

5. No raw `button`, `input`, `select`, `textarea`, `dialog`, `role="dialog|menu|tab|
   tablist|button"`, `createPortal`, `innerHTML`, `document.createElement`, inline
   `<svg>` for a meaning, or `style={{…}}` layout.
6. No import of a UI or icon package other than `@duckbugio/glass-*`; no deep import; no
   `@duckbugio/glass-native`, `/platform`, `/internal`, Tauri window or web view API.
7. No hex or `rgb()`, `env(safe-area…)`, `100vw`, viewport arithmetic,
   `position: fixed`, hand-written mask or blur, `:hover` outside
   `@media (hover: hover)`, `rem`/`em` font size, `dg-*` selector, `--dg-*` declaration.
8. No platform, device, user-agent or width-number check in the app.
9. No copy of kit code anywhere in the repository: plugin, SDK, stylesheet, component.

## 3. Behaviour

10. Root shows Menu; nested shows Back and the swipe goes to the same parent; a sheet
    opened by URL leaves the page beneath unchanged. No `useNavigate` inside a sheet or
    layer; no `popstate` or touch handler.
11. Row tap opens the record; long press and "…" show the same menu as the sheet's "…":
    same items, order, icons; destructive last, confirmed by one shared dialog;
    unavailable disabled with a reason.
12. Filters: one declaration; a sheet on touch; Clear in the header; active tint;
    opening a link does not write saved filters.
13. Every state reached: empty, filtered zero, loading, failed, no access; long text;
    the largest text size. Failed is never shown as empty.
14. Every create, edit, state change and delete run end to end on test entities: it
    appears in the right place, counts and badges update, nothing stale; failure paths
    where a scenario reaches them.

## 4. Finish

15. Both themes; accent only from `theme.accent`; one primary action per view.
16. Copy rules; every language; no `Label: N`; no long dashes; dates through
    `@duckbugio/glass-intl/date`.
17. One icon per meaning across the eight surfaces; the native menu compared by eye.
18. Accessibility: names on icon-only controls, visible focus that returns to the
    trigger, 44 pt targets, hover-only actions reachable on touch, Reduce Motion.

## 5. Stability

19. Skeleton equals the loaded layout; anchors drift at most 1 px between states; no
    console "same key"; no leaked listener; scroll kept after closing a sheet and Back.
20. On a native shell: bar buttons keep their order and do not flicker through Back
    and tab changes.

## 6. Devices

21. Captured, each next to the template's reference screen at the same device, theme
    and state: web 1280 and 390; macOS; iPhone; iPad portrait, landscape and a narrow
    split; iPhone Duo closed, half open, open, and folded with a sheet open.
    A change inside page content may limit itself to web 1280, web 390 and the iPhone
    simulator; anything touching navigation, a header, a toolbar or a sheet takes all.
22. The three signs of a native launch were confirmed first (`environment.md`).
23. The device matrix for a whole app (an audit or a migration): iPhone, iPad, iPhone Duo
    open and closed, macOS, web 1280 and web 390, light and dark for the list, plus a
    record sheet, a form, filters, settings or profile and sign-in on web, iPhone and iPad
    (`migrating.md`). Each missing cell is named in the report and in
    `design/references/README.md`, with who captures it.
24. `design/references` of an app holds that app's captures. A file byte-identical to a
    template capture claims a check that was never made; `glass doctor` fails on it.

References in `templates/app/design/references/`, as
`<blueprint>/<screen>-<device>-<theme>.png`:

| Blueprint | web, web-mobile | iphone | ipad | Duo | macos |
| --- | --- | --- | --- | --- | --- |
| list-detail-sheet | `list-*`, `loading-*`, `empty-*`, `filtered-zero-*`, `long-*`, `failed-*`, `no-access-*`, `locked-*` | `list-iphone-*`, `filtered-iphone-light`, `search-iphone-light` | `list-ipad-*` | `list-closed-duo-*`, `sheet-{open,half-open,closed}-duo-light` | `list-macos-dark` |
| entity-detail-sheet | `record-web-*`, `history-web-*` and their `web-mobile` pairs | `record-iphone-*`, `history-iphone-dark`, `discard-guard-iphone-dark`, `swipe-guard-iphone-light` | `record-ipad-light` | `sheet-*-duo-light` above | none |
| settings-hub | `hub-*`, `destination-web-mobile-*`, `preferences-*` | `hub-iphone-*`, `destination-iphone-*` | none | none | none |
| settings-form-sheet | `settings-layer-*` | `settings-layer-iphone-*` | none | none | none |
| short-form-dialog | `new-invoice-*` | `new-invoice-iphone-*` | none | none | none |
| standalone-page | `login-*` | none | none | none | none |
| menus | `row-menu-web-*`, `sheet-menu-web-*` | `row-menu-iphone-*`, `sheet-menu-iphone-*`, `filter-picker-iphone-light` | `row-menu-ipad-light` | none | none |
| chrome-navigation | `drawer-web-mobile-*` | `drawer-iphone-dark` | `rail-ipad-*` | none | none |
| filters | `facet-menu-web-*`, `filter-sheet-web-mobile-*` | see menus | `facet-menu-ipad-light` | none | none |

Before pairing, read the file's status in `references/README.md`: a `defect` row
(`list-open-duo-*`, `search-keyboard-iphone-light`, `destination-web-*`) is not a reference, and
a `to check` row predates the last change of its screen.

`*` is `light` and `dark`. Where the table says none, there is no reference yet: compare
against the blueprint and say in the report that no reference was available.

## Searches

For a codebase the lint has not been on yet, or for what lint cannot see. They exist as
rules in `design/scan.json`.

| Looking for | Search |
| --- | --- |
| Local buttons and pills | `<button`, `role="button"`, classes ending in `__button`, `__pill`, `__chip`; a `Pressable` with a label and button chrome |
| Local fields | `<input`, `<textarea`, `<select` |
| Local tabs, dialogs, menus | `role="tab`, `role="dialog"`, `role="menu"`, `createPortal` |
| Local section headers and groups | `__section`, `__group`, `__header` with an `h3`/`h4` and a rounded surface |
| Local fades | `mask-image`, `linear-gradient(` over a scroll edge, `backdrop-filter` |
| One-off values | `#[0-9a-f]{3,8}`, `rgb(`, `border-radius: <n>px`, spacing outside 4/8/12/16/20/24 |
| Chrome in a page | `position: fixed`, `safe-area-inset`, `100vw`, `100dvh`, `padding-bottom` with a large literal, a `--*-header-*` or `--*-lift` variable |
| Platform checks | `userAgent`, `navigator.platform`, `__TAURI`, `matchMedia(`, `innerWidth` |
| Own navigation | `popstate`, `history.`, `onTouchStart`, `useNavigate(` in a sheet |
| Copied kit | A folder named like the plugin or SDK, a vendored bundle, a second `styles.css`, a bundler alias to another checkout, `g-root` or other foreign kit classes in `index.html` |
| Native tooltips | `title=` on a lowercase element |
| Copy | `: {{count}}`, `count === 1 ?`, `Intl.PluralRules`, "—" in strings, a string literal in JSX |
| Menus of one entity | Every `RowActionsMenu`, `ActionsMenu`, `DropdownMenu` of the entity: two item lists, a shorter row list, another order or icon, a destructive item not last |
| Hidden unavailable actions | In an items builder, a condition that drops an item for a temporary state |
| Dates beside a row's title | A date formatter in the title's line |
| A second sheet inset | Side padding on content inside a sheet |
| Hover-only actions | `:hover` that reveals a control |
| Dead code | Components, exports, classes and locale keys with no use |

## Decide, for each finding

- **Replace** with the kit component and delete the local markup, styles, keys and
  tests it leaves behind.
- **Lift**: two sections hold the same piece and the kit has none. Propose it to
  duckglass; meanwhile one copy, built from kit parts, used by both.
- **Keep**, with a reason: it is content, not chrome (a chart, an editor, a board
  card). Content still takes colours, radii and type from tokens.
- **Defer**: large or risky. Do not half-do it; list it with the files and the reason.

Lines removed should exceed lines added. If not, something was wrapped instead of
replaced. Fix the same pattern everywhere it occurs, not only where it was found.

## Severity

| Level | Means |
| --- | --- |
| P0 | Broken on a device: content under chrome, a dead control, a crash, lost data |
| P1 | A rule of `SKILL.md` broken (own chrome, copied kit, platform branch, local control), a visible jump, a wrong state |
| P2 | Inconsistent with the blueprint: order, menu, icon, copy, token |
| P3 | Hygiene: dead code, naming, a missing scenario |

## Report

Per section: the reading (archetype, reference). What was replaced and with what, files
and lines removed. Gates and their result. The pairs, one per device. States reached.
The create/edit/delete account: every test entity created and removed. Kept, with
reasons. Deferred. Kit defects reported to duckglass. What was not checked, per device,
theme and state. Questions for the owner.
