# Blueprints: which screen shape

A screen is an instance of an archetype. Pick it from the shape of the data, open its
blueprint and the template's reference screen, then build. A request that matches no
row gets **one question** to the owner before anything is built; do not improvise an
archetype.

## Chooser

| The data is | Archetype | Blueprint | Reference in the template |
| --- | --- | --- | --- |
| A collection of records with a state, opened one at a time | List with a detail sheet | `list-detail-sheet.md` | The template's Invoices (`src/sections/invoices/InvoicesPage.tsx`) |
| One record of a list, read, acted on or edited | Entity detail sheet (read; edit in place) | `entity-detail-sheet.md` | The invoice sheet (`sheets.ts`, `InvoiceSheet.tsx`) |
| Many groups of settings with their own destinations | Settings hub and stack | `settings-hub.md` | The template's Settings (`src/sections/settings/SettingsHubPage.tsx`, `SettingsDetailPage.tsx`) |
| Options of one thing edited a few at a time; a create or edit form with more than a few fields | Settings form in a sheet | `settings-form-sheet.md` | The invoices settings layer (`InvoiceSettingsPage.tsx`) |
| Two to six fields and a submit: create, rename, add | Short form dialog | `short-form-dialog.md` | "New invoice" (`NewInvoiceDialog.tsx`); no "Rename" in 0.1 |
| A page with no chrome: sign-in, a result, an invitation | Standalone page | `standalone-page.md` | The template's sign-in (`src/login/LoginPage.tsx`) |
| Numbers and trends at a glance | Dashboard | `other-archetypes.md` | None in 0.1: generic rules only |
| Items each waiting for the viewer's decision | Decision queue | `other-archetypes.md` | None: generic rules only |
| Items moving through stages | Board | `other-archetypes.md` | None: generic rules only; no board component in the kit |
| Messages over time | Conversation | `other-archetypes.md` | None: generic rules only |
| Documents in a tree, read beside it | Browser with a reader | `other-archetypes.md` | None: generic rules only (`SplitPane`) |

Paths are the template's, under `templates/app`; in an app made from it drop the
`templates/app/` prefix (`src/...`); the captures stay in the kit. If the app has removed the
sample section, or only installs the skill, read the files at
`https://github.com/duckbugio/duckglass/tree/v0.1.20/templates/app`. Captures are in
`templates/app/design/references/<blueprint>/`, named `<screen>-<device>-<theme>.png`;
each blueprint's Reference lists its own, and `../audit.md` lists them per device.

How to choose between neighbours:

- A record of a list is **always a sheet over the list**, on every device. A nested
  page (a route with `parent`) is for a destination with its own sub-navigation, not
  for a record.
- **Short form or settings form?** Two to six plain fields with one submit: a `Dialog`.
  Groups, switches, more fields, or options edited in context: a form of rows in a
  compact sheet.
- **Settings hub or settings form?** Several destinations with their own URLs: a hub.
  One thing's options: a form in a sheet (a settings-layer route when it belongs to a
  page).
- **Dashboard or list?** If people open the items one at a time to act on them, it is a
  list, whatever counters stand above it (`StatusCards`).

## Cross-cutting blocks

Not archetypes; every blueprint relies on them and links to them:

| Block | Reference |
| --- | --- |
| Chrome and navigation | `../chrome.md`, `../shell.md` |
| Sheet chrome | `../sheets.md` |
| Entity row and entity menu | `../lists-and-rows.md`, `../menus.md` |
| Filters | `../filters.md` |
| States and feature state | `../states.md` |
| Popups and feedback | `../feedback.md` |
| Icons | `../icons.md` |
| Copy | `../copy.md` |
| Performance and stability | `../performance.md` |

## The parts of a blueprint

Every blueprint has the same parts, so you can find a rule by its place:

| Part | Answers |
| --- | --- |
| Use when / Not when | Is this the archetype, and which neighbour if not |
| Reference | The template screen and files to open before starting |
| Anatomy | Regions top to bottom, each with its exact kit component. Nothing else stands between them |
| Behaviour | Tap, long press, URL, Back and dismissal, refresh, search and filters |
| States | Which component shows each state |
| Devices | What differs per device (you get it from the kit; this is what to look at) |
| Copy | Title, counts, empty texts, button names |
| Must not | Mistakes already made on this archetype |
| Acceptance | Checks that can be run or looked at |

## Building from a blueprint

1. Say the reading back in two lines: "Customers is a list of records with a detail
   sheet, like the template's list. A row opens the customer; the sheet is one scroll:
   description, facts, action rows."
2. Ask only what the blueprint cannot answer: data, actions, rights. Never layout.
3. Open the reference screen running, on the web and on the iPhone simulator.
4. Compose from the Anatomy table with the components of `../components.md`. Copy how
   the reference uses a component, never its styles.
5. Build every state of the States table and reach each one.
6. Go through Devices, then Acceptance, then `../audit.md`.

## The app's own blueprints

A product screen that fits no archetype here, once the owner has described it, is
written down as a blueprint in the **app's** `design/blueprints/`, with the same parts,
built only from kit components. A kit rule is never restated there. A correction from
the owner about a kit rule is a duckglass issue, not a local decision.

## A reference can be wrong

Where the template's screen contradicts a blueprint or a rule of this skill, follow the
blueprint, say so in the report, and report the template's defect to duckglass. A
reference capture whose row in `design/references/README.md` says `defect` shows a known
defect: do not pair against it.
