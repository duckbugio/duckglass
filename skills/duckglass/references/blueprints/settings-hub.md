# Settings hub and stack

**Use when** a thing has many groups of settings with their own destinations: the app's
Settings, an account, a workspace. **Not when** one thing's options are edited in
context (`settings-form-sheet.md`) or there are two to six fields
(`short-form-dialog.md`).

Blocks: `../chrome.md`, `../shell.md`, `../states.md`, `../icons.md`.

## Reference

- The template's Settings, in `templates/app/src/sections/settings/`:
  `SettingsHubPage.tsx`, `SettingsDetailPage.tsx`, `AccountPage.tsx`, `PlanFooter.tsx`,
  `pages.ts`; the `settings`, `settings/:page` and `account` routes in `src/routes.tsx`.
- Captures in `templates/app/design/references/settings-hub/`: `hub-iphone-{light,dark}`,
  `destination-iphone-dark`. Not captured yet: web, iPad, Duo, macOS.

## Anatomy

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Section | A manifest section with `dockSearch: false` (no list to search); the account's hub is `account.path` with `section: ACCOUNT_ID` | The hub is a root: Menu on compact layouts |
| 2 | Hub | `SettingsHub` (`@duckbugio/glass-ui/settings`) | The page; it brings its own scroll and gutters |
| 3 | Identity (optional) | `SettingsIdentity name subtitle` | On top, where the hub is about a person or a workspace |
| 4 | Groups | `SettingsGroup title hint` | Related destinations; a title only when the rows do not say what the group is |
| 5 | Rows | `SettingsRow left right href` with `{...link(href)}` from `useSpaLinkProps()` | Icon, name, at most one summary line, the current value or "Off" as plain secondary text, chevron |
| 6 | Nested page | A route with `parent: () => '/settings'` and its own `title`; the page is again `SettingsHub` → `SettingsGroup` → rows | A destination of the hub. The header names it, so its first group has no heading repeating that |
| 7 | Forms and facts on a nested page | Rows of groups as in `settings-form-sheet.md`, region 3; a destructive action is a `destructive` row with the consequence as the group's `hint` | |
| 8 | Lists on a nested page (keys, members, integrations) | `ItemCardTwoRows` (state as `leading`, the key figure in `corner`, one meta line) with `EnabledIndicator`; the list's actions are rows of a group under it | |

In 0.1 the template's hub rows are text only (`left={t(...)}`); `SettingsRow` has no
icon prop, so a leading icon is part of the `left` node, and the template does not show
one yet. The template uses no `SettingsSideStackLayout` or `SettingsNav*`: the hub is a
page on every device.

## Behaviour

- **The same destinations in the same order** on every device.
- **Each destination has a URL**; rows are real links (`href`), so a modifier click
  opens a new tab.
- **Phone and compact iPad**: the hub is the root (Menu), a destination shows Back to
  the hub. This comes from `parent` in the route handle; nothing else knows about Back.
- **A section's own settings** (not the app's) open as a settings layer over that
  section from its gear and from their link alike (`layer: 'settings'`,
  `../shell.md`); closing returns to the section.
- **Creating and editing an item** use a dialog or a sheet, not a new page.
- **A destination with several parts is a group of rows**, each opening its own page or
  sheet; never segmented tabs.
- **A choice among a few values** (theme, language, a default) is one row with the
  current value trailing that opens a choice sheet: `SettingsRow right={<Select
  filterSheet …/>}`. Never a page of its own for it. It applies at once unless the form
  has a Save. A group of rows with `pressed` is only for a page whose whole content is
  that one choice among others of its kind.
- **Refresh** of a destination is an item of its "…", never a button beside a heading.
- **Sign out** is a `destructive` row of the account page and an item of
  `account.useMenu` on desktop.

## States

| State | Component |
| --- | --- |
| Loading | Skeleton rows in the groups' layout; `ItemCardTwoRowsSkeleton` for card lists |
| Empty list on a destination | `EmptyState` with the create action, when the list is the whole page |
| Failed | `DataFetchError` with retry |
| No access | `EmptyState`: what is missing, who grants it. `useVisible` only hides the entry; the page must still answer a direct link |
| A setting whose feature is unavailable | The row disabled with the reason as the group's hint, or `FeatureState` in place of the group |

## Devices

| | Desktop web, macOS | Phone web, iPhone | iPad | iPhone Duo |
| --- | --- | --- | --- | --- |
| Hub and destination | The hub page, then the destination with Back in the heading area; the account also has its popup menu in the sidebar | Hub is the root; a destination pushes with Back and the edge swipe, the hub visible underneath | Regular width as desktop; compact as phone | Closed: phone. Open: as iPad |
| Rows | Hover and focus states; chevron | 44 pt rows, system chevron | The same | The same |
| Width | Groups in a readable column, not stretched across the window | Full width in the gutter | Form width | Clears the side status bar |

## Copy

- The hub's title is "Settings"; destinations are nouns ("Notifications", "Billing").
- A row's summary is one short line; its value is the current value in the reader's
  words, or "Off".
- A hint is one sentence under its group.

## Must not

- A private column of nav rows, a hand-made heading, `SideMenuLayout` directly.
- A `Card` around a destination's groups; groups stand on the page's own surface.
- A `Label` "On/Off" instead of `EnabledIndicator` or a value.
- Pills in rows (role, status); labels above bordered fields; a `dl` of facts.
- A tinted danger button under a paragraph: a destructive action is a `destructive`
  row, confirmed.
- A second primary button under a group: its action is a row of the group.
- A list's own type filter (a `Select` above it) when its rows already say what they are.
- Segmented tabs for the parts of a destination.
- A heading on the destination repeating the header title.
- A date labelled with a zone it is not formatted in.

## Acceptance

1. Hub → destination → Back on a phone, by button and by swipe; the same order on
   desktop.
2. Every row opens in a new tab with a modifier click.
3. A destination opened by a direct link shows Back to the hub.
4. Next to the template's Settings at 1280 and 390, both themes, and on the iPhone
   simulator.
5. The largest text size: rows grow, values are not cut.
6. iPhone Duo: fold and unfold on a destination; Back still leads to the hub.
