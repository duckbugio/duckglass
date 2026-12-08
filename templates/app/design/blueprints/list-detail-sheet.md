# List with a detail sheet

**Use when** a collection of records with a state, opened one at a time.

This is a kit archetype. Its full blueprint (regions, rules, must-nots, acceptance) is
in the `duckglass` skill: `references/blueprints/list-detail-sheet.md`. It is not restated here.
This file only records what is this app's own.

## Reference

- Kit reference: the template app's screen for this archetype; captures in
  `references/list-detail-sheet/`.
- This app's reference section: <section id, once the owner has named one>.
- Known defects of the reference (do not copy): `list-open-duo-*` (8c: the battery ring over "Create invoice" in the open posture) and `search-keyboard-iphone-light` (S5: drawn with the Dynamic Island). Status per file: `references/README.md`.

## Anatomy

As the skill's blueprint: `Page` → `Toolbar` (`Filters`, `SearchField`, `ActionsMenu`, `SettingsButton`, `CreateButton`) → `ScrollArea` → `PageContent` → the entity's row list → `InfiniteListFooter`.

App-specific regions: none.

## Behaviour

As the skill's blueprint: A row opens its record in a query-addressed sheet over the list; long press and "…" open the entity menu.

App-specific behaviour: none.

## States

As the skill's blueprint: Loading skeleton, empty collection, filtered zero, failed, no access, next page.

How each state is reached in this app: see `environment.md` (scenarios).

## Devices

As the skill's blueprint and its `references/devices.md`. Checked on: web 1280 and
390, macOS, iPhone, iPad, iPhone Duo (closed, half open, open).

## Acceptance

1. The skill's acceptance list for this blueprint and its `references/audit.md`.
2. Pair with the kit reference at 1280 and 390, both themes, and on the iPhone
   simulator.

## Decisions

None of this app's own yet (`../decisions.md`).
