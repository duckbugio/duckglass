# Settings form in a sheet

**Use when** a thing has options edited a few at a time, in context (a section's
settings, rules, automations, access), and for the create or edit form of an entity
with more than a few fields. **Not when** there are many groups with their own
navigation (`settings-hub.md`) or two to six fields with a submit
(`short-form-dialog.md`).

Blocks: `../sheets.md`, `../feedback.md`, `../states.md`, `../icons.md`.

## Reference

- The invoices settings layer of the template:
  `templates/app/src/sections/invoices/InvoiceSettingsPage.tsx`, the
  `invoices/settings/:page?` route with `layer: 'settings'` in `src/routes.tsx`, and
  `SettingsButton href="/invoices/settings"` in `InvoicesPage.tsx`.
- Captures in `templates/app/design/references/settings-form-sheet/`:
  `settings-layer-iphone-{light,dark}`. Not captured yet: web, iPad, Duo, macOS.

## Anatomy

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Shell | Settings of a page: a route with `layer: 'settings'` opened by `SettingsButton href`. A create or edit form of an entity: a `defineSheet` sheet with `size: 'compact'` | The title names the thing being set up |
| 2 | List of items (when several) | `SettingsGroup` + `SettingsRow`: icon, name, one summary line, value or "Off", chevron | One row per rule or automation; a row opens its editor as a nested step |
| 3 | People, requests | The same rows: `Avatar`, name, one small line, small trailing buttons (one primary, a decline `IconButton`); "Remove" confirmed | One group per state; a group with nobody is left out |
| 4 | Actions on the thing | Rows of a group, each with the icon the same action has in the entity's menu; `destructive` for one that breaks something, confirmed; the consequence as the group's one-sentence `hint` | "Copy link", "Reset link" |
| 5 | Editor groups | **Every field is a row of a group**, label leading and control trailing: `SwitchGroup title hint` (or `SettingsGroup`) with `TextInput`, `Select`, `Switch`, a `TextArea` without a frame of its own. A long pick list is a `Select filterSheet` | Related rows in one group. Everything is visible: no "Advanced" disclosure |
| 6 | Read-only values | `CopyInput`, `SheetFact` | An address to copy, a last run |
| 7 | Problems | `Alert` by tone inside the form | |
| 8 | Footer | `Dialog.Footer`: Cancel, then Save | The end of the form, also for a form inside a `SettingsHub` page (the template's `ProfilePage`): no `Button` row of the app's own under the last group. A destructive action is in the header menu, not in the footer |

Row layout is the kit's: the label keeps its natural width up to 60% of the row and
wraps only between words; the value takes the rest and a long value ends with an
ellipsis. Do not set widths in the app.

## Behaviour

- **The gear opens the form over its page; closing returns to the page.** It never
  leads to another section. Links inside a settings layer stay in the layer; one Back
  or close leaves it.
- **An editor is a nested step**: Back on the left, close on the right, its own title.
- **Save applies and returns to the list**; the sheet stays open. On a phone the footer
  is the end of the form and scrolls with it, its buttons full width; the save error
  (`Alert`) stands right above it. Never pinned over the fields.
- **Unsaved changes guard** Back, close and swipe.
- **On/off is a `Switch` row**, a consent included, and so is a yes/no choice of the
  form. Never a `Checkbox`. All fields share the row height.
- **What explains a choice is the group's `hint`**, one sentence under the group.
  Never text placed by hand, never a paragraph above the form.
- **Name and value of a row share the row's size**; the value is plain text in the
  secondary colour.
- **Placeholders are short**: "Required", "Optional", or an example of the value. Never
  a sentence.
- **A choice that enables the primary action** (a consent) is the last group, right
  above that action.
- **The same icon** stands for a setting in the list and in its editor.
- **Every group of a sheet stands on one surface** (the group's own). A group of
  choices is rows of a group, never a white card with a shadow beside grey groups.
- Delete is confirmed with `ConfirmDeleteModal`.
- The form scrolls in the shell's scroll area like every sheet: fields fade under the
  native header.

## States

| State | Component |
| --- | --- |
| Loading | Skeleton rows in the list; `Button loading` on Save |
| No items | `EmptyState` with the section icon and the create action, when the list is the whole sheet |
| An empty list among other groups | Left out; one quiet row when the reader would wonder. Never `EmptyState` or a sentence in a card |
| Failed to load | `DataFetchError` with retry |
| Save failed | `Alert` in the form; the form keeps its values |
| Feature not available | `FeatureState` |

## Devices

| | Desktop web, macOS | Phone web, iPhone | iPad | iPhone Duo |
| --- | --- | --- | --- | --- |
| Sheet | A centred compact card over a dimmed backdrop | Large sheet; footer actions stacked full width at the end of the scroll | Short forms at the 540 pt form width; do not stretch two controls across a page sheet | Clears the side status bar |
| Labels | One line | A long label wraps between words; the value is not cut. Check each language | The same | The same |
| Switch rows | As is | System-size targets, 44 pt | The same | The same |

## Copy

- The title names the thing ("Invoice settings", "Reminders"), not the action.
- Row labels are a few words. No internal or implementation terms.
- Submit is "Save" for an edit, "Create" or "Add" for a new thing (`../copy.md`).

## Must not

- Labels above bordered fields; a bordered textarea inside a group; a `Checkbox` for a
  setting or a consent; a loose `Switch` with text beside or under it.
- A "More settings" disclosure.
- A sentence as a row label; a hint longer than one sentence; a hint class of the app.
- A setting's description as a paragraph above the form.
- An action row without an icon beside rows that have one; a text field without a
  placeholder.
- A label split inside a word or squeezed by its value.
- A submit pinned over the fields of a long form on a phone; a lone button aligned right.
- Save buttons both per field and in the footer.
- A centred tinted button with a paragraph for an action.
- Form padding on top of the sheet's inset.
- A heading inside repeating the sheet's title.

## Acceptance

1. Gear → form → nested editor → Back → close; edit, try to leave, confirm the guard.
2. The gear opens the form over its page and closing returns to the page; a cold link
   opens it over the page too.
3. `../sheets.md` checks.
4. Every control is a row of a group; every explanation is a group's `hint` and lines
   up with the labels; no disclosure, no checkbox, no framed textarea.
5. On the iPhone simulator in the app's longest and shortest language: no label splits
   a word, no value is cut, the form fades under the header, Save is reached by
   scrolling to the end.
6. The largest text size: rows grow, nothing clips.
7. Next to the template's settings layer at 1280 and 390, both themes.
