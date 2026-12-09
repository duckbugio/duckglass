# <App name> design config

The project half of the `duckscreen` skill for an app built on **duckglass**. duckscreen
is the method (build and audit flows); the `duckglass` skill is the knowledge about the
kit (components, devices, shell, every rule about chrome); this folder holds only what
is this product's own: its sections, product blueprints, owner decisions and words.

A kit rule is never restated here. A correction that is about the kit is reported to
duckglass ("fix the owner"), not written into `decisions.md`.

This folder ships with the duckglass template app, already valid
(`node <duckscreen>/tools/validate.mjs --project design` from the app root); an app keeps
it and fills it in.

## What good means here

**<One phrase from the owner: what a screen of this product should feel like.>**

Until the owner says otherwise: it looks and behaves like the template app on every
device, and nothing in it was drawn by hand.

## Read in this order

1. `SKILL.md` of the `duckglass` skill (the rules that are not negotiable).
2. This file. 3. `sections.json`. 4. `decisions.md`. 5. `anti-patterns.md`.
6. The blueprint the request resolves to (here, then the skill's full version) and the
   blocks it links. 7. `environment.md`.

## Blueprints

| Blueprint | Kit reference (template app) | App reference | Full rules |
| --- | --- | --- | --- |
| [List with a detail sheet](blueprints/list-detail-sheet.md) | the template's list section | `invoices` | skill: `references/blueprints/list-detail-sheet.md` |
| [Entity detail sheet](blueprints/entity-detail-sheet.md) | the record of that section | `invoices` | skill: `references/blueprints/entity-detail-sheet.md` |
| [Settings hub and stack](blueprints/settings-hub.md) | the template's Settings | `settings` | skill: `references/blueprints/settings-hub.md` |
| [Settings form in a sheet](blueprints/settings-form-sheet.md) | the list section's settings layer | `invoices` | skill: `references/blueprints/settings-form-sheet.md` |
| [Short form dialog](blueprints/short-form-dialog.md) | "New invoice" of the list section | `invoices` | skill: `references/blueprints/short-form-dialog.md` |
| [Standalone page](blueprints/standalone-page.md) | the template's sign-in | `login` | skill: `references/blueprints/standalone-page.md` |

Cross-cutting blocks (kit rules, in the skill): [chrome and navigation](blueprints/chrome-navigation.md),
[sheet chrome](blueprints/sheet-chrome.md), [entity row and menu](blueprints/entity-row-and-menu.md),
[menus](blueprints/menus.md), [filters](blueprints/filters.md), [states](blueprints/states.md),
[popups and feedback](blueprints/popups-and-feedback.md), [icons](blueprints/icons.md),
[performance and stability](blueprints/performance.md).

No blueprint yet: dashboard, decision queue, board, conversation, browser with a
reader. The skill has generic rules only (`references/blueprints/other-archetypes.md`);
a request there gets one question first, and its answer becomes a blueprint of this
app in `blueprints/`.

The captures of these references are listed in `references/README.md` (files in
`design/references/`). They are the kit's reference screens, not an app's: `glass init`
removes them from an app made from the template and leaves a README that links them at
the installed tag; the app's folder then holds its own captures.

## Policy

- **Only the kit.** Every element is a component, token or mixin of `@duckbugio/glass-*`.
  The gates are the `app` presets of `@duckbugio/glass-config` and `npx glass doctor`;
  neither is waived.
- **New components**: the agent may propose one, never slip one in. It shows the need,
  the nearest kit piece and why it cannot do the job, and a single-purpose proposal.
  A piece one section needs stays in that section, built from kit parts; a piece two
  sections need is a request to duckglass.
- **Audit**: fix without asking P2 and P3 findings and any P1 that is a mechanical
  replacement by a kit component; ask first when a fix changes behaviour, data or copy
  the owner chose.
- **Before building**: say the reading back in two lines (section, archetype,
  reference); show a screen spec only for a new archetype or a deviation.
- **Before "done"**: lint, tests, locale parity and `doctor` pass; every state reached;
  both themes; web 1280 and 390 and the iPhone simulator always; macOS, iPad and iPhone
  Duo (closed, half open, open) when the change touches navigation, a header, a toolbar
  or a sheet; each capture next to its reference. Everything not checked is listed.
- **Platform conventions**: the kit's presentation on each device wins over the
  current look of any screen.
- **Language**: this config is in English; strings in every locale of the app in the
  same change.
- **Native plumbing**: out of scope for a screen. `nativeSkill` in `screen.config.json`
  is `duckglass`: its `references/native.md` says where the line is. Bridge or plugin
  defects are reported to duckglass, not worked around.
- **Test data**: the CRUD pass runs only on entities the agent created, named with the
  section's `testPrefix`, and removes them.

## Tools

```sh
node <duckscreen>/tools/validate.mjs --project design
node <duckscreen>/tools/inventory.mjs --project design --section <id>
node <duckscreen>/tools/scan.mjs --project design --section <id>
node <duckscreen>/tools/icons.mjs --project design --section <id>
```

`scan.json` holds the kit's search patterns (own chrome, raw controls, copied kit,
platform checks, literals, copy, menus, stability). `icons.mjs` reads menu items by
their `icon:` property, given as a value (`icon: icons.copy`; `icons.itemIconForm:
"value"`), counts the members of `icons`, `appIcons` and `FILTER_ICONS` as icons
(`icons.namespaces`), and finds both builders, `invoiceItems` and `useInvoiceActions`
(`icons.itemBuilders`). It needs a duckscreen whose `icons.mjs` knows `itemIconForm`.

## Queue

<Which section is built or audited next.>
