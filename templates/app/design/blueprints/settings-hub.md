# Settings hub and stack

**Use when** many groups of settings with their own destinations.

This is a kit archetype. Its full blueprint (regions, rules, must-nots, acceptance) is
in the `duckglass` skill: `references/blueprints/settings-hub.md`. It is not restated here.
This file only records what is this app's own.

## Reference

- Kit reference: the template app's screen for this archetype; captures in
  `references/settings-hub/`.
- This app's reference section: <section id, once the owner has named one>.
- Known defects of the reference (do not copy): `destination-web-*` (8e-desktop: on the desktop a destination has no Back and no heading). Status per file: `references/README.md`.

## Anatomy

As the skill's blueprint: `SettingsHub` → `SettingsIdentity` → `SettingsGroup` → `SettingsRow` links; a destination is a nested route with `parent`.

App-specific regions: none.

## Behaviour

As the skill's blueprint: The hub is a root; a destination shows Back to the hub; every row is a real link.

App-specific behaviour: none.

## States

As the skill's blueprint: Loading, empty list on a destination, failed, no access.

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
