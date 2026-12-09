# The `duckglass` skill: outline

Structure of `skills/duckglass/`: what a coding agent in a **new** app loads to build
screens that are right on macOS, iPhone, iPad, iPhone Duo and the web without guessing.
This is the outline an engineer fills in; the "Distils" columns name the DuckBug
documents to rewrite product-neutrally (paths relative to the DuckBug repository).

```text
skills/duckglass/
  SKILL.md                 the contract and the three recipes; under 200 lines
  references/
    start-app.md           from the template to a running app; Tauri side; doctor
    shell.md               manifest, routes, sheets, settings layer, navigation from app code
    components.md          need → component tables with import entries; tokens; "do not use"
    devices.md             the device matrix and the rules that hold everywhere
    chrome.md              where navigation, search, filters and actions stand; taps
    sheets.md              sheet chrome, sizes, insets, URL, nested steps
    lists-and-rows.md      rows, the items builder, row menu, long press
    menus.md               action and selection menus, groups, order, native
    filters.md             facets, strip, filter sheet, shortcuts
    states.md              empty, filtered zero, loading, failed, no access, feature state
    feedback.md            tooltips, popovers, confirmations, toasts, inline errors
    icons.md               one meaning, one icon; adding an icon; native artwork
    copy.md                wording, plurals, dates, languages
    theming.md             accent, light and dark, Dynamic Type, accessibility
    performance.md         subscriptions, keys, long lists, layout stability
    native.md              what is native, acknowledgement, blocked and dimmed; what not to touch
    environment.md         how to run and capture each platform
    audit.md               the gates, the checklist and the searches
    migrating.md           moving an existing app (vanilla or copied code) onto the kit
    blueprints/            README (chooser), one file per full archetype, other-archetypes.md
```

## Relation to duckscreen

**duckscreen is the method, duckglass is the knowledge about one kit.** They do not
overlap and neither is copied into the other.

- duckglass ships a **ready duckscreen project config** at `templates/app/design/`
  (copied into an app with the template; since the step 4 review there is no root
  `design/`): `screen.config.json` (`kit: "duckglass"`, `nativeSkill:
  "duckglass"`), `components.md` (points to `references/components.md`), the generic
  `blueprints/` as links to the skill's blueprints, `scan.json` with the kit's search
  patterns, `environment.md`, an empty `sections.json`, `decisions.md` and
  `anti-patterns.md` pre-filled with the kit-level ones. The reference screens are the
  template app's own, with captures in `design/references/`.
- With duckscreen installed, build and audit run by its flows (resolve, spec, pair,
  CRUD pass, learn) and read duckglass for every rule about components and devices.
- Without duckscreen, `SKILL.md` carries a short build recipe and `audit.md` a
  checklist that are enough alone. The skill recommends installing duckscreen and says
  so once.
- An app's own `design/` holds only what is its own: sections, product blueprints,
  owner decisions, vocabulary. A kit rule is never restated there; a correction that
  is about the kit becomes an issue or a change in duckglass ("fix the owner").

## SKILL.md

Front matter: `name: duckglass`; description triggers on any work on screens,
navigation, sheets, lists, forms, filters, menus or states of an app that depends on
`@duckbugio/glass-*`, on starting such an app, and on moving an app onto the kit. States
the kit version it describes.

### Up front: the rules that are not negotiable

Stated in the first screen of the file, each with its one-line reason.

1. **Only the kit.** Every element is a component, token or mixin of `@duckbugio/glass-*`.
   No local button, field, tab strip, dialog, header, colour, radius or fade. A need
   with no component: stop and ask; do not build it locally.
2. **The app has no chrome of its own.** No header, tab bar, sidebar, Back button or
   swipe handler in app code. Chrome comes from the manifest and from what a page
   registers. Never `position: fixed`, `env(safe-area-inset-*)`, `100vw`, `100dvh`
   arithmetic, a bottom padding "for the tab bar", or a header offset variable.
3. **Fix the owner.** A kit component that looks wrong is reported or fixed in
   duckglass, then every caller is checked. Never a page-level margin, offset, `:has()`
   patch or copied component.
4. **Never copy kit code.** Packages are installed at one version. No vendored bundle,
   no copied plugin or SDK, no copied stylesheet, no import from another product's
   checkout.
5. **One component, every device.** The component owns its native presentation. A page
   never branches on the platform, the device or the width class for layout that the
   kit owns.
6. **React pages from the kit.** No `innerHTML`, no hand-written DOM for interface, no
   "island" that wraps part of a hand-made page.
7. **One place per decision.** A section is declared once in the manifest; an entity
   has one row, one icon map and one items builder used by every menu.
8. **Tokens, not literals.** No hex, `rgb()`, one-off radius or spacing; text sizes in
   plain `px` or `--dg-type-*`.
9. **Every string through `t` / `countText`**, in every language of the app, in the
   same change.
10. **Look before "done".** Both themes; web 1280 and 390; iPhone simulator; iPad,
    macOS and iPhone Duo (closed, open) when the change touches navigation, a header,
    a toolbar or a sheet. Say what was not checked.

### Then, three recipes (each a numbered list of ten lines or fewer)

- **Start an app** → `references/start-app.md`: copy the template, set name, bundle id
  and accent, run `npx glass doctor`, run each platform by `environment.md`.
- **Add a section**: pick the archetype by the table in `blueprints/README.md` → one
  `section()` entry in the manifest (id, group, title, path, icon) → routes with
  `glassRoute` → the page inside `WorkspacePage` → the entity's row, icon map and items
  builder → `defineSheet` for the record → every state → locales → the device matrix.
- **Add or change a screen**: name the need, find its row in `components.md`, open the
  blueprint and the template's reference screen, copy how the reference uses the
  component (props, nesting), never its styles.

### Then

A routing table "the task mentions X → read Y" over the references; the report format
(what changed, what was checked per device and theme, what was not, questions).

## References

| File | Purpose | Distils | Key rules it must contain |
| --- | --- | --- | --- |
| `start-app.md` | A running, correctly configured app in one sitting | `frontend/src-tauri` (config, capabilities, `vendor/wry/DUCKBUG_PATCH.md`), plugin `README.md` "Install", ARCHITECTURE §8–9 | Template only, never a blank project. The exact `Cargo.toml` lines incl. the wry patch. Capabilities. Window and iOS project settings and why each exists. `doctor` before any UI work. What the app's `index.html` contains (root node, nothing else: no kit classes, no skeleton markup) |
| `shell.md` | The manifest and route contract with a worked example | `frontend/docs/navigation-agent-skill.md`, `FRONTEND_CONTRACT.md` "Structure", "Scroll and navigation"; `design/blueprints/chrome-navigation.md` "Adding or moving a section" | Types of `GlassManifest`, `SectionDef`, `glassRoute`, `defineSheet`. Root has Menu, a route with `parent` has Back; never both. Groups are docks: order equals sidebar order; no one-item dock. Sheets are query-addressed. `standalone` and `immersive` layouts. What the app supplies vs what the shell owns (the table from ARCHITECTURE §4) |
| `components.md` | The one lookup: need → component → "do not use" | `frontend/docs/ui-kit.md` "Tokens", "Components" (all seven tables), "Changing the kit"; `design/components.md` | The tables by group with the import entry. Token table with `--dg-*` names and values (spacing 4–24, radius scale, control heights 32/40/48, field 44, gutters 12/16/20). Colour meaning (danger, warning, positive, info, accent). Snapping to the scale. `Button` tones and "one primary per view". `Pressable` vs `Button`. New component: proposed, never slipped in; no god objects |
| `devices.md` | One composition, six presentations | `ui-kit.md` "Devices"; `duckbug-ui/SKILL.md` "Phone", "Foldable"; `FRONTEND_CONTRACT.md` "Native glass and portals" | The matrix (rows: navigation, toolbar, tabs, dialogs, detail, menus, row actions, gutters, text, targets; columns: desktop web, phone web, iPhone, iPad regular, iPhone Duo, macOS). Rules everywhere: the shell owns safe areas, keyboard and dock clearance, each added once; hover is an enhancement; one scroll owner per region; phone lists run edge to edge and become a card on the open foldable; long text gets `min-width: 0`, its control `flex: none`; 44 pt targets on touch. Wide touch layout is `useTabletLayout`, never a device check. Foldable: closed, half open, open, fold with a sheet open |
| `chrome.md` | Where things stand and what taps do | `design/blueprints/chrome-navigation.md` (matrix, Taps, Under a sheet, Must not, Acceptance); decisions D-NAV-01…04, D-092 | Per-device placement of navigation, lead control, title, toolbar order (filters lead; search and actions trail; create last), search (docked circle beside the tab bar), filters, entity actions, detail, refresh. Tap table (active tab re-tap scrolls to top or returns to root; title tap scrolls up; Back reveals the real previous screen; rows open, long press opens the menu). Navigation items are real links. Under a sheet the page keeps its header. The must-not list. Acceptance steps |
| `sheets.md` | Every sheet looks and moves the same | `design/blueprints/sheet-chrome.md`, `entity-detail-sheet.md`; D-003, D-005, D-006, D-023, D-024, D-026, D-068, D-069, D-072, D-094, D-109, D-135 | Which shell: detail layer for records and editors, `Dialog` for short forms and filters, `ConfirmDialog` for decisions. Header: title and controls on one 44 pt line; subtitle for when/who; trailing order "…", close. One side inset owned by the layer; content declares none. First row 16 px under the header. One background, one scroll owner (`WorkspaceScrollArea` in the under-header container). No tabs in a sheet: parts are rows that open their own sheet. No pull to refresh in a sheet; Refresh is an item of its "…". `wide` vs `compact` on a desktop; 540 pt form width on iPad. Nested step: Back left, close right, own title. A native sheet is another document: use the DOM guards, never `instanceof` |
| `lists-and-rows.md` | Rows that read at 390 px and act the same everywhere | `design/blueprints/list-detail-sheet.md`, `entity-row-and-menu.md`; `ui-kit.md` "One menu per entity", "In a list row the title has priority"; D-001, D-040, D-056, D-065, D-091 | A row opens its record on tap. Anatomy: leading state mark in its tone, title with the width, at most one short token beside it, one meta line joined with " · " with the moment last. No badges for the usual state. One primary button at most, the rest in `RowActionsMenu` (the long press on touch). One items builder per entity used by the row menu, the sheet's "…" and the native menu. One entity, one row component everywhere, with the full record. `InfiniteListFooter`, pull to refresh on a page list only |
| `menus.md` | One anatomy for every menu | `design/blueprints/menus.md`; `duckscreen/references/menus.md`; D-016, D-027 | Action menu vs selection menu (`presentation="actions"`: system menu at its button; a sheet is for choices). Item shape. Fixed group order (open and navigate; edit; share and copy; run and change state; … ; destructive last), separators between groups only. Only the destructive item is coloured, and it is confirmed. Unavailable is disabled with a reason in `description`, never hidden; one function decides for every menu. Every item has its own icon. The same menu in the header of every screen the entity opens into |
| `filters.md` | Filters declared once, placed by the shell | `design/blueprints/filter-sheet.md`; `FRONTEND_CONTRACT.md` filter paragraphs | Facets defined once per section and passed to `WorkspaceFilters`. A pill: facet icon, label, count when active (multi-select only). On touch every filter opens `FilterSheet`, single choice and date range included. "All" first in its own group; extra conditions as a switch group; Clear in the sheet header, trailing. Option icons only when they tell options apart. Clear returns to the first-visit view. Opening a URL never writes saved filters. Never a page-owned pill, select or filter drawer |
| `forms-and-settings.md` | Three form shapes and when each applies | `design/blueprints/short-form-dialog.md`, `settings-form-sheet.md`, `settings-hub.md`; `ui-kit.md` "Forms"; D-039, D-045, D-048, D-050, D-074, D-SET-01, D-SET-04 | Short form (2–6 fields): `Dialog` with header, form, footer; title names the result; a lone field has no visible label. Settings form: every field is a row of a group (label leading, value trailing), no labels above bordered fields, no disclosure for "more"; hint belongs to the group, one sentence; actions on the thing are rows with their menu icon, destructive ones confirmed; Save ends the form. Settings hub: grouped rows (icon, name, one summary line, value, chevron), same destinations on desktop and phone, each with a URL; a section with several parts is rows, never segmented tabs. Every text field has a short placeholder. Fields are 44 px; state never changes height |
| `states.md` | Five states that are never confused | `ui-kit.md` "States"; `design/blueprints/feature-state.md`; `FRONTEND_CONTRACT.md` "Empty-state semantics"; D-007, D-087, D-088, D-110 | Empty collection (section icon, create action when permitted), filtered zero (reset), loading (a skeleton with the loaded layout, in the same surface, `role="status"`), failed (`DataFetchError` with retry, in the interface's words), no access. Failed with nothing to show is never the empty state; empty only after a successful load. `FeatureState` for off / in progress / failed where a result will stand: icon, title, one sentence, one action or a pair. No mascot or generic illustration |
| `feedback.md` | Which popup for which need | `design/blueprints/popups-and-feedback.md`; D-032 | The "which one" table (tooltip, popup, help, dialog, confirmation, toast, alert, failed region). Confirmation: the title is the question with the object and a count; one primary button named with the verb; one dialog per decision shared by every entry point; the kit's bottom sheet on every platform. Nothing needed to act lives only in a tooltip. A write the user started never fails silently |
| `icons.md` | One meaning, one icon, on every surface | `design/blueprints/icons.md`; `ui-kit.md` "Icons"; `duckscreen/references/icons.md`; D-015, D-CALLS-05 | Icons only from `@duckbugio/glass-icons` or `defineIcon`; never another package or inline SVG. Where an icon comes from: entity kind/status from a map next to the entity with its tone; an action from the items builder; a facet from the facet; a section from the manifest. The eight surfaces that must agree. Native menus and bars draw our artwork; the SF Symbol is the fallback and comes from the icon itself. An icon earns its place by telling items apart; no repeated icon in one list or menu |
| `copy.md` | Interface text | `ui-kit.md` "Copy"; `duckbug-ui/SKILL.md` copy bullets; D-042, D-061, D-066 (generalised), D-070, D-073 | Sentence case. Natural phrases, never `Label: N`. Plurals only through `countText`. Every language of the app in the same change; parity test. Create/add/edit naming ("New invoice" / "Create"; "Add" / "Add"; edit → "Save"). No long dashes. Say each fact once. One word per thing (the app's `vocabulary.md`). No implementation terms. Actions named as familiar apps name them. Dates only through `glass-intl/date` |
| `theming.md` | Brand, themes, text size, accessibility | `ui-kit.md` "Tokens" (type, colour), "Light, dark and accessibility"; ARCHITECTURE §6 | Brand is `theme.accent`, nothing else; no kit CSS override. Text colours are the `--dg-text-*` set; fills are fills, never text. Both themes checked on every change. Dynamic Type: plain `px` or type tokens, no fixed height around text; check the largest size. Reduce Motion and Reduce Transparency. Accessible names, visible focus that returns to the trigger, status never by colour alone |
| `performance.md` | Nothing jumps, nothing leaks | `design/blueprints/performance.md`; `duckscreen/references/performance.md`; `FRONTEND_CONTRACT.md` motion paragraphs | Skeleton equals the loaded layout; anchors drift at most 1 px between states. Keys are entity ids with a component prefix. Rows are memoised. Lists above the threshold are virtual. Every listener, observer and timer is cleaned up. An event updates the one query it concerns. Surfaces that carry native anchors move by the kit's motion drivers, never by a stylesheet `transform` transition. A claim about speed comes with a measurement |
| `native.md` | What a screen author must know about the bridge, and where the line is | plugin `README.md` ("Compatibility and lifecycle", input models); `FRONTEND_CONTRACT.md` "Native glass and portals"; anti-patterns A-105, A-110, A-111, A-116 | An app never calls the plugin: components do. A native control keeps its DOM anchor; icon, label and tint come from it. Boxless hosts take no clipping or transform. Native siblings sit above web portals: overlays go through the kit's overlay stack. Parts of one native group declare their order. Pinch zoom and old systems fall back to HTML. Bridge gaps are reported to duckglass, never worked around in a page. `doctor` output explained |
| `environment.md` | Start and capture every platform | `design/environment.md` (Web, simulators, macOS, Checks, Never) with product commands replaced by the template's tasks | One command per platform from the template's Taskfile. Simulators: iPhone, iPad, iPhone Duo (which display to capture closed and open). A dev server started without the native-shell environment shows no glass: check the launch before blaming the kit. Browser fallback alone is not a native test. Do not edit while a signed-in device runs an auto-reloading server |
| `audit.md` | Check a screen or a whole app against the kit | `duckbug-ui-audit/SKILL.md`; `design/scan.json`; `duckbug-ui/SKILL.md` "Before saying done"; `duckscreen/references/audit.md` | The checklist below; the searches as `scan.json` patterns; replace / lift / keep with a reason / defer; lines removed should exceed lines added |
| `migrating.md` | Move an existing app onto the kit | the first consumer's failure analysis (brief), ARCHITECTURE §10 step 6 | Order: delete copies → install packages → manifest and routes → pages one section at a time by blueprint → delete old chrome and CSS. Never keep the old chrome "until later"; never mix a hand-made page with kit islands |

## Blueprints

`references/blueprints/README.md` holds the chooser table (shape of the data →
archetype) and the list below. Every blueprint has the same parts: use when / not when,
reference screen in the template, anatomy as a region table with exact components,
behaviour (tap, URL, Back, refresh), states, devices, must not, acceptance.

| Generic archetype | From DuckBug blueprint | Reference in the template | Status in 0.1 |
| --- | --- | --- | --- |
| List with a detail sheet | `list-detail-sheet.md` | section 1 of the template | full |
| Entity detail sheet (read; edit in place) | `entity-detail-sheet.md` | the record of section 1 | full |
| Settings hub and stack | `settings-hub.md` | the template's Settings | full |
| Settings form in a sheet | `settings-form-sheet.md` | a form in Settings | full |
| Short form dialog | `short-form-dialog.md` | "New …" and "Rename" in section 1 | full |
| Dashboard | `dashboard.md` | gallery fixture | generic rules only |
| Decision queue | `decision-queue.md` | gallery fixture | generic rules only |
| Board | `board.md` | none | generic rules only; the board component stays in DuckBug |
| Conversation | `conversation.md` | none | generic rules only (bubbles, composer gap, immersive layout) |
| Browser with a reader | `browser-reader.md` | gallery fixture (`WorkspaceSplitPane`) | generic rules only |
| Standalone page (sign-in, result, invite) | anti-patterns A-AUTH-*, A-062; D-058 | the template's sign-in | full |

Cross-cutting blocks are the reference files above, not blueprints: chrome, sheets,
rows, menus, filters, states, feedback, icons, performance. `call-room.md` stays in
DuckBug: it is a product screen.

A request that matches no archetype gets one question to the owner before anything is
built; the agent does not improvise an archetype.

## Audit checklist (content of `audit.md`)

Composition
1. The section is in the manifest once; its routes carry `glassRoute`; no other
   navigation list exists in the app.
2. The page is `WorkspacePage` → toolbar → content → one scroll area. Nothing fixed.
3. The screen matches its blueprint's region table; a record is a sheet over its list.

Kit
4. No raw `button`, `input`, `select`, `textarea`, `role="dialog|menu|tab"`,
   `createPortal`, `innerHTML`, inline `<svg>` for a meaning, or `style={{…}}` layout.
5. No import of a UI or icon package other than `@duckbugio/glass-*`; no deep import.
6. No hex, `rgb()`, `env(safe-area…)`, `100vw`, `dvh` arithmetic, `position: fixed`,
   hand-written mask or blur, `:hover` outside `@media (hover: hover)`, `rem`/`em` font size.
7. No platform, device or user-agent check in the app.

Behaviour
8. Root shows Menu; nested shows Back and the swipe goes to the same parent; a sheet
   opened by URL leaves the page beneath unchanged.
9. Row tap opens; long press and "…" show the same menu as the sheet's "…": same
   items, order, icons; destructive last, confirmed; unavailable disabled with a reason.
10. Filters: one declaration; sheet on touch; Clear in the header; active tint.
11. Every state reached: empty, filtered zero, loading, failed, no access; long text;
    largest text size.

Finish
12. Both themes; accent only from `theme.accent`; one primary action per view.
13. Copy rules; every language; no `Label: N`; dates through the kit.
14. One icon per meaning across the eight surfaces; native menu compared by eye.

Stability
15. Skeleton equals the loaded layout; no console "same key"; no leaked listener.

Devices
16. Web 1280 and 390; iPhone; iPad both orientations and a narrow split; macOS;
    iPhone Duo closed, half open, open, and folded with a sheet open.

Project
17. `npx glass doctor` passes; one kit version in `package.json` and `Cargo.toml`;
    no copied kit, plugin or stylesheet anywhere in the repository.

## How the skill prevents each failure of the first consumer

| What went wrong | What prevents it | Where |
| --- | --- | --- |
| The plugin was copied into the app and drifted from its source | Rule 4; install by one version from the registry and a tagged git dependency; `doctor` compares JS and crate versions; audit item 17 | SKILL.md, `start-app.md`, `audit.md` |
| The JS SDK was copied into the app | The app never calls the SDK: `glass-ui`/`glass-shell` own every call; lint forbids importing `@duckbugio/glass-native` from app code | `native.md`, `glass-config` |
| A 1.6 MB bundle built from another product's checkout through a bundler alias, plus a copied 493 KB stylesheet | Published packages with compiled CSS and tree-shakeable entries; rule 4 names "import from another product's checkout" and "copied stylesheet" explicitly | SKILL.md, `start-app.md` |
| Gravity components and icons re-exported into the app | The kit has no Gravity; audit item 5; lint rule on foreign UI and icon imports; `components.md` lists the kit component for every need that was taken from Gravity (Checkbox, Card, Progress, TextInput, Select, ThemeProvider) | `components.md`, `audit.md` |
| Shell pieces (top bar, bottom navigation) imported one by one and assembled by hand | They are not exported. The only way to get chrome is `createGlassApp` with a manifest | `shell.md`, rule 2 |
| Pages in vanilla JS with `innerHTML`, React islands from one 1385-line file | Rule 6; the template is a React app with one file per page; "add a section" recipe; audit item 4; `migrating.md` forbids the mixed state | SKILL.md, `migrating.md` |
| Own `mobile-back.js` and `native-chrome.js` re-implementing Back swipe and chrome | Back is `glassRoute({parent})`; the shell owns the gesture; rule 2 forbids navigation touch and `popstate` handlers; audit item 8 | `shell.md`, `chrome.md` |
| Fixed header with `calc(80px + env(safe-area-inset-top))` | The shell owns safe areas and adds each once; stylelint fails on `env(safe-area…)` and `position: fixed` in app code | `devices.md`, `glass-config`, audit item 6 |
| Hard-coded 96 px bottom padding for the tab bar | Dock clearance is reserved by the shell inside the scroll owner (`WorkspaceScrollArea`); the page has no bottom padding to set | `devices.md`, `chrome.md` |
| `width: 100vw` | Named in rule 2 and in the lint; the foldable's side status bar is the stated reason | `devices.md` |
| `--kvitno-header-lift` style offset hacks | Rule 3: a wrong offset is a kit defect to report; no app-level variable may position chrome; audit item 6 | SKILL.md |
| Hex colours in CSS | Rule 8; stylelint; brand through `theme.accent` only | `theming.md`, `components.md` |
| Gravity classes (`g-root`, `g-skeleton`) in `index.html` | `start-app.md` states what `index.html` holds (the root node only); skeletons are kit components rendered by React; the startup boundary is the shell's | `start-app.md`, `states.md` |
| Instructions said "reuse the components, find the matching screen and check its imports": no contract, no blueprints, every screen guessed | The skill is the contract: rules up front, a need → component table, a blueprint per archetype with a region table, a runnable reference screen in the template, and an audit checklist. A new app's `AGENTS.md` is one line: "UI: use the `duckglass` skill; UI project config: `design/`" | whole skill |
| No reference to look at, so "done" meant "compiles" | Rule 10; the template's captures in `design/references/`; with duckscreen, the pair with the reference is required before "done" | `environment.md`, duckscreen config |

## Writing rules for whoever fills this in

- Product-neutral: no DuckBug section, entity or decision number in the text. A rule is
  stated with its reason, not with "D-091". Examples use invoices, contacts, notes.
- Each rule lives in one reference file; others link to it.
- Component names, props and token names are checked against the published packages by
  a test that greps the skill for identifiers and resolves them against the exports.
- English only. The skill never restates the duckscreen method.
- A rule that the lint or `doctor` enforces says so, so the agent runs the check
  instead of reading the code.

## As built (step 5, 2026-12-08)

Where `skills/duckglass/` and `design/` differ from the outline above, and why. The
skill is authoritative; the text above keeps the DuckBug source names in its "Distils"
columns.

- **Names.** Every rule is written with the short public names of ARCHITECTURE section 3
  (`Page`, `Toolbar`, `ScrollArea`, `PageContent`, `Filters`, `SearchField`,
  `ActionsMenu`, `CreateButton`, `SettingsButton`, `DetailSheet`, `SettingsGroup`,
  `SettingsRow`, `ConfirmDialog`), not `Workspace*`. There is no `section()` helper:
  a section is an object of `defineManifest({sections})`, and routes use
  `manifest.route(...)`.
- **Sheets.** Records are `defineSheet` sheets wrapped by the shell in `ScrollArea` +
  `PageContent` (`scroll: 'own'` is the exception); the skill no longer tells a sheet to
  build its own scroll with `useSheetUnderHeader`. Sizes are `wide` (default, content)
  and `compact` (forms, short records). The sheet names itself with `useSheetHeader`.
  A sheet is listed on its route.
- **Settings.** Settings beside a page are a route with `layer: 'settings'` opened by
  `SettingsButton href` (there is no `SectionDef.settings`). The hub blueprint is built
  on `SettingsHub` / `SettingsGroup` / `SettingsRow` as the billing example uses them.
- **Layouts.** `layout: 'immersive'` was dropped from the shell: a page with its own
  fixed regions marks its root `data-dg-fixed-content` (and `data-yields-back-swipe`
  for a board). Conversation and board stay "generic rules only" with a
  `TODO(step4/7)` for a kit thread frame.
- **Shell rules added to SKILL.md** from the step 3 review: hook-named manifest fields
  (`title` is not a hook), plain route objects (no `lazy`/`loader`), kit navigation
  inside a sheet or layer, sheets listed on their route, `useVisible` is not a guard,
  `dockSearch: false`.
- **Icons.** A menu item carries `icon` (a `GlassIcon`); `symbol` and
  `nativeIconSelector` are no longer something an app sets. `icons.md` says so and
  documents `defineIcon` and `npm run icon:add`.
- **`forms-and-settings.md` is not a file.** Its rules live in the three form
  blueprints (`settings-hub.md`, `settings-form-sheet.md`, `short-form-dialog.md`) and
  the Forms table of `components.md`, so each rule has one home.
- **Blueprints.** Six full files (list with a detail sheet, entity detail sheet,
  settings hub, settings form in a sheet, short form dialog, standalone page) and one
  `other-archetypes.md` holding the generic rules of dashboard, decision queue, board,
  conversation and browser with a reader. The gallery fixtures the outline named for
  three of them do not exist yet.
- **SKILL.md** is under 200 lines (not 150): each rule names the `glass-config` guard
  that enforces it. Rule 10 is "guards pass, doctor passes, every state, every device
  next to the template reference".
- **`design/`** (now `templates/app/design/`, ruling 5 of the step 4 review) is a config
  that passes duckscreen's `validate.mjs` (0 errors). Because
  the validator requires the blueprint headings in `design/blueprints/<id>.md`, those
  files are short stubs with the headings that point to the skill's blueprint, not bare
  links. `sections.json` ships with no sections and a `sectionTemplate`; the template's
  own sections are added in step 4. `anti-patterns.md` is pre-filled with the kit-level
  rows (`K-001` …), each naming the guard or scan rule that catches it; `scan.json` has
  48 rules in duckglass names.
- **Not done here** (outline, "Writing rules"): the test that greps the skill for
  identifiers and resolves them against the package exports. It belongs to a package
  test folder, which this step did not touch.
- **Waiting for step 4**: every `TODO(step4)` in the skill and in `design/` (template
  file names, task names, simulator commands, reference captures, `doctor` output).
