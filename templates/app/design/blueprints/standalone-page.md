# Standalone page

**Use when** a screen outside the chrome: sign-in, a result, an invitation.

This is a kit archetype. Its full blueprint (regions, rules, must-nots, acceptance) is
in the `duckglass` skill: `references/blueprints/standalone-page.md`. It is not restated here.
This file only records what is this app's own.

## Reference

- Kit reference: the template app's screen for this archetype; captures in
  `references/standalone-page/`.
- This app's reference section: <section id, once the owner has named one>.
- Known defects of the reference (do not copy): none recorded. Status per file: `references/README.md`.

## Anatomy

As the skill's blueprint: A `layout: 'standalone'` route: a centred column with the brand, the form or an `EmptyState` outcome, links.

App-specific regions: none.

## Behaviour

As the skill's blueprint: Signed-out visitors are redirected with `returnTo` and come back; actions are links.

App-specific behaviour: none.

## States

As the skill's blueprint: Idle, submitting, failed, checking a link, outcome.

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
