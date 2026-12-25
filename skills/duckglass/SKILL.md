---
name: duckglass
version: 0.1.41
description: Build, change or audit the interface of a Tauri app made with the duckglass packages (@duckbugio/glass-shell, glass-ui, glass-icons, glass-intl, glass-config) so it is right on macOS, iPhone, iPad, iPhone Duo and the web. Use when starting such an app from the template, adding a section, page, sheet, dialog, list, row, form, filter, menu, action or state, touching navigation, headers, tabs or Back, checking a screen against the guidelines ("what is wrong here", "audit this page"), or moving an existing app onto the kit. Read before editing any UI file of an app that depends on @duckbugio/glass-*.
---

# duckglass

duckglass 0.1.41 (the `version` above; `npx glass doctor` checks that it equals the
packages'). An app is **a manifest, routes and pages**. The shell draws all chrome on
every device; the kit owns every control and its native Liquid Glass presentation. You
write content and declare where it belongs. You never write chrome.

The one model to copy is the template app (`templates/app`, started with
`npx degit duckbugio/duckglass/templates/app#v0.1.41 my-app`). Copy how it uses a component
(props, nesting), never styles.

**Paths** in this skill are the template's. In an app made from it, drop the
`templates/app/` prefix (`templates/app/src/routes.tsx` is `src/routes.tsx`). The
reference captures are the exception: they stay in the kit
(`templates/app/design/references/` at the tag), and `glass init` clears them from the
app, whose `design/references/` holds its own captures. If the app has removed the
sample sections, or only installed the skill, read them at
`https://github.com/duckbugio/duckglass/tree/v0.1.41/templates/app`.

## Rules that are not negotiable

Each is checked by the `app` preset of `@duckbugio/glass-config` (`npm run lint`) or by
`npx glass doctor` where a guard is named. A failing guard is fixed in the code, never
waived: `eslint-disable` is banned.

1. **Only the kit.** Every element is a component, token or mixin of `@duckbugio/glass-*`,
   imported from a package entry, never a deep path. No local button, field, tab strip,
   dialog, header, colour, radius or fade; no other UI or icon package. No `src/ui`,
   `src/components` or `src/shared/ui` folder of local pieces: a composition used twice
   lives next to its entity. A need with no component: stop and ask. Guards:
   `glass/no-raw-controls`, `glass/no-foreign-ui`; `doctor` `local-kit`.
2. **The app has no chrome.** No header, tab bar, sidebar, Back button, drawer, swipe or
   `popstate` handler in app code. Never `position: fixed`, `env(safe-area-inset-*)`,
   `100vw`/`100dvh` arithmetic, a bottom padding "for the tab bar" or a header offset
   variable. Chrome comes from the manifest and from what a page registers. Guards:
   `glass/no-chrome-styles`, `glass/no-navigation-handlers`, stylelint
   `glass/no-position-fixed`, `glass/no-safe-area-env`, `glass/no-viewport-arithmetic`.
3. **Fix the owner.** A kit component that looks wrong is a duckglass defect: report it
   (or fix it in duckglass), then check every caller. Never a page margin, offset,
   `:has()` patch, override of a `dg-*` class or `--dg-*` token, or a copied component.
   No `className` or `style` on a kit component, no CSS module class that only pads one.
   A `TODO(duckglass)` marks a reported kit defect; it never ships a visibly broken
   screen: fix the kit first, or leave the screen out (`doctor` `kit-todos` fails on one
   in a route's page). Guards: `glass/no-kit-classes`, `glass/no-kit-classname`, stylelint
   `glass/no-kit-selectors`, `glass/no-kit-tokens`, `glass/no-spacing-only-classes`.
4. **Never copy kit code.** Packages are installed at one version from the registry, the
   crate by its git tag. No vendored bundle, copied plugin, SDK or stylesheet, no
   bundler alias into another checkout. The app never imports `@duckbugio/glass-native`,
   `@tauri-apps/api/window|webview` or `@duckbugio/glass-ui/platform`. Guard:
   `glass/no-chrome-imports`; `doctor` checks the packages, the crates' source and copies.
5. **One component, every device.** The component owns its native presentation. A page
   never branches on platform, device, user agent or a width number; the sanctioned
   answers are `useLayoutMedia()` and `useTabletLayout()`. Guard: `glass/no-platform-checks`.
6. **React pages from the kit.** No `innerHTML`, `document.createElement`,
   `dangerouslySetInnerHTML`, no hand-built DOM, no "island" inside a hand-made page.
   `index.html` holds the root node and the template's pre-paint block, nothing else.
   No raw `<a>`, landmarks, headings or `onClick` on a plain element; no inline `style`.
   Guards: `glass/no-dom-building`, `glass/no-raw-controls`, `glass/no-inline-style`;
   `doctor` checks `index.html`.
7. **One place per decision.** A section is declared once, in the manifest. An entity
   has one row component, one icon and tone map, one items builder used by every menu.
8. **Tokens, not literals.** No hex, `rgb()`, one-off radius or spacing. Text sizes in
   plain `px` or `--dg-type-*`. Brand is `theme.accent` only. `:hover` only inside
   `@media (hover: hover)`. Guards: stylelint `glass/no-raw-colors`,
   `glass/font-size-units`, `glass/hover-in-hover-media`, `glass/no-raw-radius`,
   `glass/no-chrome-offsets`.
9. **Every string through `t` / `countText`**, in every language of the app, in the
   same change. Sentence case, no long dashes, no `Label: N`. Guard:
   `glass/no-literal-strings`.
10. **Look before "done".** Lint and `doctor` pass; every state reached; both themes;
    every device the change touches captured next to the template's reference screen.
    `design/references` holds the app's own captures only, never a copy of the
    template's (`doctor` `references`). Say what was not checked.

Shell rules that compile but break at run time:

- Manifest fields the shell calls as hooks are named `use*` (`useBadge`, `useVisible`,
  `useSignedOut`, `usePending`, `useAvatar`, `useSubtitle`, `useMenu`,
  `startup.useReady`, `startup.usePending`): call hooks only there. `title`, `redirect`,
  `match` are plain functions: no hooks inside; `title` is called at render so the
  language can change.
- Routes are plain objects (`GlassRouteObject`): no `lazy`, `loader`, `action`,
  `errorElement`. Code splitting is `React.lazy` in `element`; data is the app's layer.
- Navigate with the kit everywhere (`useNavigation`, `useLinkProps`, the shell's
  `useSpaLinkProps`, `sheet.link`/`open`/`close`), never react-router's `useNavigate`,
  `<Link>` or `location.href` (lint: `glass/no-router-navigation`,
  `glass/no-navigation-handlers`). Reading the route (`useParams`, `useLocation`) is fine.
- Every sheet is listed in `sheets` of the route it opens over (a parent route's list
  covers its children). `useVisible` hides a navigation entry; it is not a route guard.

## Recipe 1: start an app

1. `npx degit duckbugio/duckglass/templates/app#v0.1.41 my-app`. Never a blank Tauri
   project and never files copied from another product.
2. `npm install`, then `npx glass init --name "My App" --id com.example.myapp` (add
   `--slug my-app` when the name has no Latin letters): it renames every place the name
   and bundle id live. Set `theme.accent` in `src/theme.json`, then
   `npx glass native`.
3. Install this skill into the app, at the packages' version:
   `npx degit duckbugio/duckglass/skills/duckglass#v0.1.41 .claude/skills/duckglass`.
   The template's `AGENTS.md` already points agents at it and at `design/`; keep it.
4. `npx glass doctor`. Fix every finding before any UI work.
5. Run web, macOS and the simulators by `design/environment.md`; confirm the three
   signs of a native launch in `references/environment.md`.

Before 0.1.0 is on npm and tagged, `references/start-app.md` ("Before the release")
gives the same steps against a duckglass checkout.

## Recipe 2: add a section

1. Pick the archetype by the chooser in `references/blueprints/README.md`. No match:
   ask one question; do not invent an archetype.
2. One entry in `sections` of the manifest: `id`, `group`, `title: () => t(...)`,
   `path`, `icon` (a `GlassIcon`), optional `useBadge`, `dockSearch: false` when the
   section has no list to search.
3. Routes with `manifest.route({section, sheets})`; a nested route adds `parent` and
   `title`.
4. The page: `Page` → `Toolbar` (`PageTabs`, `Filters`, `SearchField`, `ActionsMenu`,
   `SettingsButton`, `CreateButton`) → `ScrollArea` → `PageContent`;
   `useHeaderTitle(title, subtitle?)`.
5. Next to the entity: its row component, its icon and tone map, its items builder.
6. `defineSheet` for the record, listed on the route; rows use `sheet.link(id)`.
7. Every state: loading skeleton, empty, filtered zero, failed, no access, locked
   feature (`FeatureState`), and long content. The template reaches each one with
   `?scenario=loading|empty|filtered|error|no-access|locked|long|save-error`
   (`src/mock/scenario.ts`; `states.md`).
8. Strings in every locale file; `checkParity` passes.
9. The audit checklist (`references/audit.md`) on the device matrix.

## Recipe 3: add a screen, sheet, filter or action

- **Screen or sheet.** Name the need, find its row in `references/components.md`, open
  the blueprint and the template's reference screen. A record or editor is a
  `defineSheet` sheet (`wide` for content, `compact` for forms and short records); two
  to six fields are a `Dialog`; a decision is a `ConfirmDialog`. A nested page is a
  route with `parent`, and `split: true` when its parent stays on screen beside it on
  a desktop (a hub's section, a list beside its record). A page that draws its own
  light copy of the parent under the Back swipe (a chat thread over its list) sets
  `ownsBackUnderlay: true`, so the shell draws none: two underlays would claim the same
  native controls, and the parent's buttons would vanish until the swipe ends. Such a
  page runs its push entrance with `enterOverBackUnderlay` and waits on
  `navigationSettled`, both from `@duckbugio/glass-shell`. Settings beside a page are a
  route with `layer: 'settings'` opened by `SettingsButton href`.
- **Filter.** Add a `FilterFacet` to the section's one facet list passed to
  `<Filters facets onClear>`. Nothing else: the shell places it per device.
- **Action.** Add it to the entity's items builder, in its group; open the row menu and
  the sheet menu and compare. A page-level action goes into the `Toolbar`
  (`ActionsMenu` item, or `CreateButton` for the one create action). A helper for what is open
  (ready questions, an assistant) is one `FloatingMenu` beside the scroll area. Unavailable is
  `disabled` with the reason in `description`, never hidden.

## Where to look next

| The task mentions | Read |
| --- | --- |
| a new app, Cargo, capabilities, `index.html`, doctor | `references/start-app.md` |
| manifest, routes, Back, `defineSheet`, sign-in, badges | `references/shell.md` |
| "which component for…", imports, tokens | `references/components.md` |
| iPhone, iPad, iPhone Duo, macOS, web, safe areas, widths | `references/devices.md` |
| header, toolbar, search, tabs, drawer, taps | `references/chrome.md` |
| a sheet, its header, inset, scroll, size, nested step | `references/sheets.md` |
| a list, a row, long press, pagination, refresh | `references/lists-and-rows.md` |
| a menu, "…", destructive action, disabled item | `references/menus.md` |
| filters, facets, saved filters | `references/filters.md` |
| empty, loading, error, no access, feature off | `references/states.md` |
| tooltip, popover, confirmation, toast, form error | `references/feedback.md` |
| an icon, a native menu's artwork | `references/icons.md` |
| wording, plurals, dates, languages | `references/copy.md` |
| brand colour, dark theme, text size, accessibility | `references/theming.md` |
| re-renders, keys, long lists, layout jumps | `references/performance.md` |
| native glass, "not acknowledged", blocked or dimmed controls | `references/native.md` |
| running a simulator, capturing a screen | `references/environment.md` |
| check, clean up, "before saying done" | `references/audit.md` |
| an existing app with copied or hand-made UI | `references/migrating.md` |
| which screen shape; forms; settings; sign-in page | `references/blueprints/README.md` |

## With duckscreen

`duckscreen` is the build and audit method; this skill is the knowledge about the kit.
The app's `design/` folder (shipped by the template) is a ready duckscreen project
config. With duckscreen installed, run its flows and read this skill for every rule
about components and devices. Without it, the recipes above and `references/audit.md`
are enough; installing duckscreen is recommended. The app's `design/` holds only what is
its own (sections, product blueprints, owner decisions, vocabulary); a kit rule is never
restated there.

## Report back

What changed, by file. Checks run and their result (lint, stylelint, tests, parity,
`doctor`). Per device and theme: what was looked at next to which reference. States
reached. What was not checked and why. Kit defects found and reported, each
`TODO(duckglass)` left in the code with the screen it touches and how that screen looks
now (a screen that looks broken is not shipped). Questions.
