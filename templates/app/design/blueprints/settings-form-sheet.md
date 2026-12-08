# Settings form in a sheet

**Use when** options of one thing edited in context; a create or edit form with more than a few fields.

This is a kit archetype. Its full blueprint (regions, rules, must-nots, acceptance) is
in the `duckglass` skill: `references/blueprints/settings-form-sheet.md`. It is not restated here.
This file only records what is this app's own.

## Reference

- Kit reference: the template app's screen for this archetype; captures in
  `references/settings-form-sheet/`.
- This app's reference section: <section id, once the owner has named one>.
- Known defects of the reference (do not copy): none recorded. Status per file: `references/README.md`.

## Anatomy

As the skill's blueprint: A settings-layer route or a compact sheet: groups whose rows are the fields (label leading, control trailing), one-sentence group hints, `Dialog.Footer`.

App-specific regions: none.

## Behaviour

As the skill's blueprint: The gear opens it over its page; an editor is a nested step; Save ends the form; unsaved changes are guarded.

App-specific behaviour: none.

## States

As the skill's blueprint: Loading, no items, failed to load, save failed, feature not available.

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
