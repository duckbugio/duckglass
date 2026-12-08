# Anti-patterns

Mistakes already made in apps built on the kit, each with the rule that prevents it
and the check that catches it. `K-…` are kit-level and ship with the template; the
rule lives in the `duckglass` skill and is only named here. Add `A-…` rows for this
product whenever the owner has to point something out.

## Kit-level: the app drew or copied what the kit owns

| # | Mistake | Rule | Caught by |
| --- | --- | --- | --- |
| K-001 | The native plugin copied into the app, drifting from its source | Never copy kit code; the crate by git tag at one version | `glass doctor` (versions); scan `copied-kit` |
| K-002 | The plugin's JS SDK copied into `src` and called from pages | The app never calls the SDK | lint `glass/no-chrome-imports` |
| K-003 | A vendor bundle built from another checkout through a bundler alias; a copied kit stylesheet | Packages from the registry at one version | scan `copied-kit`; `glass doctor` |
| K-004 | Another UI kit's components and icons re-exported for pages | Only the kit | lint `glass/no-foreign-ui` |
| K-005 | Top bar and bottom navigation assembled by hand in the app | The app has no chrome: `createGlassApp` with a manifest | They are not exported; scan `raw-overlay-role` |
| K-006 | Pages in vanilla JS with `innerHTML`; React "islands" in a hand-made page | React pages from the kit; never mix | lint `glass/no-dom-building` |
| K-007 | Own Back-swipe and chrome scripts | Back is `parent` in the route handle | lint `glass/no-navigation-handlers` |
| K-008 | A fixed header with `calc(… + env(safe-area-inset-top))` | The shell owns safe areas, added once | stylelint `glass/no-position-fixed`, `glass/no-safe-area-env` |
| K-009 | A hard-coded bottom padding for the tab bar | Dock clearance is the shell's, inside the scroll owner | scan `chrome-offset` |
| K-010 | `width: 100vw` | Width comes from the container (the foldable's side bar) | stylelint `glass/no-viewport-arithmetic` |
| K-011 | A `--<app>-header-lift` variable nudging chrome | Fix the owner: a wrong offset is a kit defect to report | scan `chrome-offset` |
| K-012 | Hex colours in CSS | Tokens; brand is `theme.accent` | stylelint `glass/no-raw-colors` |
| K-013 | Another kit's classes and skeleton markup in `index.html` | `index.html` holds the root node and the template's pre-paint block | `glass doctor`; stylelint on `index.html` |
| K-014 | "Reuse the components, find a matching screen" as the whole instruction | The skill, the template's reference screens, this folder | `AGENTS.md` names both |
| K-015 | "Done" meaning "compiles" | Look before done: each device next to the reference | the audit checklist |

## Kit-level: shell and routes

| # | Mistake | Rule | Caught by |
| --- | --- | --- | --- |
| K-020 | A hook called in a section `title` | Hooks only in `use*` manifest fields; `title` is a plain function | lint `react-hooks/rules-of-hooks` |
| K-021 | `lazy` or `loader` on a route | Plain route objects; `React.lazy` in `element` | `createGlassRoutes` throws; scan `route-data-fields` |
| K-022 | react-router `useNavigate` inside a sheet or settings layer | Kit navigation only there | scan `router-navigate` |
| K-023 | A sheet not listed on its route | `sheets: [...]` on the route it opens over | `useSheet` warns in development |
| K-024 | `useVisible` used as a route guard | It hides the entry; the page answers a direct link | review |
| K-025 | A content record in a compact sheet, a form in a wide one | `wide` for content, `compact` for forms and short records | review |
| K-026 | A record as a page that replaces its list | A query-addressed sheet over the list | blueprint acceptance |
| K-027 | A local scroller or padding inside a sheet | The shell's scroll and one inset | scan `local-section`; sheet acceptance |

## Kit-level: screens

| # | Mistake | Rule | Caught by |
| --- | --- | --- | --- |
| K-030 | A row that does not open on tap, or only from an icon button | A row opens its record | list acceptance |
| K-031 | A row menu shorter than the sheet menu; two hand-written lists | One items builder per entity | menus acceptance |
| K-032 | A menu item hidden because it cannot run now | Disabled with the reason in `description` | scan `menu-item-hidden-by-state` |
| K-033 | A `DropdownMenu` of actions without `presentation="actions"` | Sheets are for choices | scan `menu-without-actions-presentation` |
| K-034 | Tabs splitting a sheet | Parts are rows that open their own sheet | scan `tabs-in-sheet` |
| K-035 | Pull to refresh inside a sheet | Refresh is an item of the sheet's "…" | scan `pull-to-refresh-in-sheet` |
| K-036 | A short form opened as a full sheet | `Dialog` for two to six fields | blueprint |
| K-037 | A status badge or a status word in a row | The leading mark in its tone | list acceptance |
| K-038 | A date beside a row's title | The moment closes the meta line | list acceptance |
| K-039 | An error line and the empty state together; an error shown as empty | Empty only after a successful load | states |
| K-040 | A skeleton of another composition than the loaded one | Skeleton equals the loaded layout | pair loading with loaded |
| K-041 | Actions revealed only on hover | Hover is an enhancement | stylelint `glass/hover-in-hover-media` |
| K-042 | Text under a control with a long value | `min-width: 0` on text, `flex: none` on the control | long-text state |
| K-043 | A fill token used for text; `rem` font sizes; a fixed height around text | Text colours are `--dg-text-*`; plain `px` or type tokens | stylelint `glass/font-size-units`; scan `fixed-text-height` |
| K-044 | `instanceof` on nodes inside a native sheet | `isElement`, `isHTMLTag`, `isSvg` | lint `glass/no-dom-instanceof` |
| K-045 | A wrapper with `overflow: hidden` or a transform around kit chrome: native controls vanish | No clipping or transform on ancestors of chrome | native acceptance |
| K-046 | A typed SF Symbol or a look-alike icon in a native menu | The `GlassIcon` carries its symbol; our artwork is drawn | scan `typed-symbol`; compare by eye |
| K-047 | The same icon on every row or every option | An icon earns its place by telling items apart | icons acceptance |
| K-048 | `Label: N`; a hand-picked plural; a string in one locale only | `countText`; every language in the same change | scan `label-colon-count`, `manual-plural`; parity test |
| K-049 | A native screen judged from a browser, or from a simulator fed by a plain dev server | Check the launch first | `environment.md` |
| K-050 | A page-level margin, offset or `:has()` patch for a kit component | Fix the owner | stylelint `glass/no-kit-selectors` |

## This product

| # | Mistake | Rule | Blueprint |
| --- | --- | --- | --- |
| A-001 | | | |
