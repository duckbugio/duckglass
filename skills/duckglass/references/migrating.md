# Moving an existing app onto the kit

For an app that already has an interface: vanilla pages, copied kit code, another UI
library, hand-made chrome. The target is the same as a new app: a manifest, routes,
React pages from the kit, nothing copied.

## What the first attempt taught

An app was built "from the kit" without the shell, a template or a contract. Each row
is something to look for and delete; none is something to keep "until later".

| Found in the app | Why it happened | What replaces it |
| --- | --- | --- |
| The native plugin copied into the app, already drifting from its source | No install path | The crate by git tag (`start-app.md`); `doctor` compares versions |
| The plugin's JS SDK copied into `src` | Pages called native themselves | Nothing: the app never calls it. `glass/no-chrome-imports` |
| A 1.6 MB vendor bundle built from another product's checkout through a bundler alias, plus a copied 493 KB stylesheet | No published packages | `@duckbug/glass-*` from the registry, with compiled CSS and tree-shakeable entries |
| Another UI kit's components and icons re-exported for pages | The kit had gaps then | Kit components for every one of them (`components.md`): `Checkbox`, `Card`, `Progress`, `TextInput`, `Select`; icons from `@duckbug/glass-icons`. `glass/no-foreign-ui` |
| Shell pieces (top bar, bottom navigation) imported one by one and assembled by hand | There was no app shell | `createGlassApp` with a manifest; those pieces are not exported |
| Pages in vanilla JS with `innerHTML`, React "islands" from one 1400-line file | No page model | React pages, one file per page, `Page` → `Toolbar` → `ScrollArea`. `glass/no-dom-building` |
| Own Back-swipe and native-chrome scripts | No router integration | `manifest.route({parent})`; the shell owns the gesture. `glass/no-navigation-handlers` |
| A fixed header with `calc(80px + env(safe-area-inset-top))` | The page drew chrome | The shell owns safe areas. Stylelint `glass/no-position-fixed`, `glass/no-safe-area-env` |
| A hard-coded 96 px bottom padding for the tab bar | The same | Dock clearance is reserved once inside the shell's scroll owner. `glass/no-inline-style`, stylelint `glass/no-chrome-offsets` |
| `width: 100vw` | The same | Width comes from the container. `glass/no-viewport-arithmetic` |
| A `--<app>-header-lift` variable nudging chrome | A wrong offset patched in the page | Rule 3: a wrong offset is a kit defect to report. Stylelint `glass/no-chrome-offsets` |
| Hex colours in CSS | No token rule | `--dg-*` tokens; brand through `theme.accent`. `glass/no-raw-colors` |
| Another kit's classes (`g-root`, a skeleton class) in `index.html` | A hand-made splash | `index.html` holds the root node and the template's pre-paint block; `doctor` checks it |
| Instructions that said "reuse the components, find a matching screen, check its imports" | No contract, no blueprints | This skill, the template's reference screens, `design/` |

## Order

Do it in this order. Each step leaves the app running.

1. **Start beside, not inside.** Create the template app (`start-app.md`) in a new
   folder or branch. Do not add kit packages to the old build "to try them".
2. **Carry over what is the product's**: the data layer (API client, stores, auth),
   locale strings, product art, the Tauri identifiers and signing. Not styles, not
   layout, not components.
3. **Write the manifest**: every destination of the old navigation becomes a section
   or a nested route. Group them as docks. Decide `home`, the account, signed-out.
4. **Routes**: one plain route object per screen; nested ones get `parent`; records
   that were pages or modals become `defineSheet` sheets over their list.
5. **One section at a time**, by its blueprint (`blueprints/README.md`): page, row,
   icon map, items builder, sheet, states, locales. Finish and audit a section before
   the next. The old app stays the reference for behaviour and data, never for layout.
6. **Delete**: when the last section is over, remove the old interface entirely:
   copied plugin and SDK, vendor bundle, copied stylesheet, navigation scripts, the old
   `index.html` markup, every foreign class and dependency. Then `doctor` and the full
   audit (`audit.md`).

## Rules

- **Never mix.** A hand-made page with a kit component inside ("an island") has no
  shell: no safe areas, no native layering, no Back. It will be wrong on every device
  but the one it was looked at on. A page is either fully on the kit inside the shell,
  or not migrated yet and not shipped in the new build.
- **Never keep the old chrome "until later".** The first thing the new build has is
  the shell; the last thing the old build loses is nothing, because it is not carried.
- **Never port styles.** A screen is rebuilt from its blueprint with kit components;
  its old CSS is read for intent (which facts, which order) and then deleted. If the
  new screen needs more than a few lines of layout CSS, something local is being
  rebuilt: find the kit component.
- **Never port a local component that has a kit equivalent**, even if it "looks
  better". A real gap is proposed to duckglass.
- **Behaviour is carried, composition is not.** What a row opens, which actions exist,
  which filters, which states: from the old app and its owner. Where they stand: from
  the blueprint.
- **Path-addressed records become query-addressed sheets.** `/invoices/42` as a page
  turns into `/invoices?invoice=42` over the list. Keep a redirect only if real users
  have such links.
- **One version.** While migrating, the packages come from the registry at one
  version. Not from a linked checkout, not from a tarball built locally.

## Mapping the old to the new

| Old | New |
| --- | --- |
| A navigation list, tab bar, sidebar | `manifest.sections` and `groups` |
| A Back button, a swipe handler | `parent` in the route handle |
| A modal or page with a record | `defineSheet`, `wide` or `compact` |
| A modal with a few fields | `Dialog` with `Dialog.Form` and `Dialog.Footer` |
| `confirm()` | `ConfirmDialog` / `ConfirmDeleteModal` |
| A toolbar with search, filter chips, an add button | `Toolbar`: `Filters`, `SearchField`, `ActionsMenu`, `CreateButton` |
| A table or a list of cards | `RecordList`, `TableSelection`, `ItemCardTwoRows` |
| A settings page of fields | `SettingsHub` → `SettingsGroup` → rows (`blueprints/settings-form-sheet.md`) |
| A spinner, "no data", an error text | Skeleton, `EmptyState`, `DataFetchError` (`states.md`) |
| A toast library | `useToaster` |
| An i18n library, a date library | `@duckbug/glass-intl` and `/date` |
| CSS variables of the app's palette | `theme.accent`; tokens |
| A platform check | Nothing; or `useLayoutMedia` / `useTabletLayout` for the app's own content |

## Done when

- No file outside `node_modules` duplicates kit code.
- The lint of the `app` preset and `npx glass doctor` pass with no waiver.
- Every screen was paired with a template reference on each device (`audit.md`).
- The old interface's files and dependencies are gone from the repository, not just
  unused.
