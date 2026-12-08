# Entity detail sheet

**Use when** one record opened to be read, acted on or edited.

This is a kit archetype. Its full blueprint (regions, rules, must-nots, acceptance) is
in the `duckglass` skill: `references/blueprints/entity-detail-sheet.md`. It is not restated here.
This file only records what is this app's own.

## Reference

- Kit reference: the template app's screen for this archetype; captures in
  `references/entity-detail-sheet/`.
- This app's reference section: <section id, once the owner has named one>.
- Known defects of the reference (do not copy): none recorded. Status per file: `references/README.md`.

## Anatomy

As the skill's blueprint: A `defineSheet` sheet: `useSheetHeader` (title, subtitle, the entity menu) → lead → description → facts as one group of rows → action rows → long content → `SheetFooter` in the edit variant.

App-specific regions: none.

## Behaviour

As the skill's blueprint: Opens over the page it came from; one scroll, no tabs; Refresh is an item of the "…"; parts open as their own sheets.

App-specific behaviour: none.

## States

As the skill's blueprint: Loading, failed, not found or no access, feature state per group.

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
