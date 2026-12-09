# Copy

Interface text: wording, plurals, dates, languages. Everything goes through
`@duckbugio/glass-intl`.

## Mechanics

```ts
import {t, countText} from '@duckbugio/glass-intl';

t('invoices.title');                    // flat keys
t('invoice.titleWithId', {id});         // 'Invoice {{id}}'
countText('invoices.due', count);       // reads invoices.due.one / .few / .many / .other
```

- **Every visible string is a key.** No literal text in JSX, in `aria-label`, in a
  placeholder, in a toast, in a manifest `title` (the examples in this skill show
  literals only for brevity).
- **Every language of the app in the same change.** A new or changed key is added to
  every file in `src/locales`. The parity test (`checkParity` from
  `@duckbugio/glass-intl/testing`) fails on a missing, extra, empty or
  parameter-mismatched key.
- **Plurals only through `countText(key, count)`**, with `.one`, `.few`, `.many`,
  `.other` forms in every language that needs them. Never `count === 1 ? … : …`, never
  a switch on the language, never `Intl.PluralRules` in app code.
- **Manifest and route titles are functions** (`title: () => t('invoices.title')`), so
  a language switch renames the chrome without a reload.
- **The kit's own strings** (`glass.*`: Close, Back, Cancel, Clear, Search, "Nothing
  found", retry, pagination) ship in en, ru, de, es, fr, pt. An app key of the same
  name overrides one; do that only for a real product reason. An app language outside
  those six must supply the `glass.*` keys itself.
- Keys are named by place and meaning (`invoices.empty.title`), not by text. Delete a
  key with its last use.

## Wording

- **Sentence case** for titles, buttons, labels and menu items: "Create invoice", not
  "Create Invoice".
- **Natural phrases, not `Label: N`.** "3 invoices due", "12 customers", "No invoices
  yet". A colon is for a name and its value in a fact row, where the two are separate
  elements.
- **No long dashes** in interface text: use a period, a colon or a comma. A range uses
  "–". "—" stays only as an empty value.
- **Say each fact once.** A status mark and a progress line do not both say "done"; a
  heading does not repeat the header title.
- **One word per thing**, from the app's `design/vocabulary.md`. The entity has one
  name in the sidebar, the title, the empty state, the menu and the toast.
- **The reader's words.** No implementation or internal terms (protocol names,
  providers, gateways, ids, fingerprints). Say what happens.
- **Actions are named as familiar apps name them** ("Terminal", not "Connect").
- **Status words come from the entity's map**: the same words in the row, the sheet and
  the filter.

## Create, add, edit

| Flow | Dialog title | Submit | Page button |
| --- | --- | --- | --- |
| Create | "New invoice" | "Create" | "Create invoice" (`CreateButton label`) |
| Add an existing or external thing | "Add server" | "Add" | "Add server" |
| Edit | The thing or "Edit invoice" | "Save" | "Edit" in menus, everywhere |
| Rename | "Rename invoice" | "Save" | "Rename" |
| Delete | "Delete invoice?" / "Delete 3 invoices?" | "Delete" | "Delete" |

A menu item uses the same verb as the dialog it opens and that dialog's submit button.

## Patterns

| Place | Pattern |
| --- | --- |
| Section title | The plural noun: "Invoices" |
| Sheet title | The entity kind or the entity: "Invoice 1042"; one line |
| Sheet subtitle | When, how long, who: quiet facts that are not rows |
| Section names in a sheet | Nouns in sentence case |
| Fact row | Label, value: the only place a name and its value stand apart |
| Empty collection | "No invoices yet" plus one sentence about what appears here |
| Filtered zero | "Nothing matches" plus a reset button |
| Failure | What could not be loaded, then Retry. Not the server's message |
| Confirmation | The question with the object and a count; the verb on the button |
| Group hint | One sentence under the group. Never a paragraph above a form |
| Placeholder | A word or two: "Required", "Optional", or an example (`server.example.com`). Never a sentence. Check it at 320 px |
| Row label in a form | A few words. Never a sentence |
| Toggle in a menu | What will happen ("Pause"), not the current state |
| Meta line | Facts joined with " · ", the moment last |
| Count in a pill or tab | The component's count slot, not text glued on |

## Dates, numbers, time zones

Only through `@duckbugio/glass-intl`; never `toLocaleString`, `Intl.DateTimeFormat` or a
date library in app code.

| Need | Function |
| --- | --- |
| A moment in a row | `humanDateTime(value, {compact: true})` from `/date`: "26 Nov, 17:27" |
| A moment in a sentence, a sheet or a tooltip | `humanDateTime(value)`: "today at 15:17", "26 November 2026 at 15:17" |
| A date alone | `formatDate(value)` |
| A date with time | `formatDateTime(value)` |
| A range | `formatRange(from, to)` |
| "in 3 days", "yesterday" | `relativeTime(value)` |
| A clock time | `clockTime(value)` |
| Date arithmetic | `startOfDay`, `addDays`, `dateTime()` (zone-aware) |
| "Today" that updates at midnight | `dayStart` with `useSyncExternalStore` |
| A number | `formatNumber(value)` from `/number` |
| A short count | `formatCompactCount(count)`: "1.2k" |
| The display zone | `setTimeZone(zone)`, `getTimeZone()` from `/timezone` |

- One date format in a list.
- Values are milliseconds, a `Date` or a string. A string without a zone
  (`2026-03-08`, `2026-03-08T09:30`) is a wall time in the display zone.
- Every function shows the display zone. Never label a date "UTC" unless it is
  formatted in UTC.
- A locale per language where the bare tag is wrong: `createGlassApp({intl: {locales:
  {pt: 'pt-PT'}}})`.

## Checking

- Switch to the longest language of the app and to the shortest: labels wrap between
  words, values are not cut, nothing slides under a control.
- A state that shows a date in another language than the copy is a setup bug: the
  language is set through the shell's intl, not on one library.
- Search the diff for: `: {{count}}`, `count === 1`, `getPluralRules`, "—" in strings,
  a capital letter in the middle of a button label, a string literal in JSX.

## Must not

- A literal string in a component; a string in only one locale file.
- `Label: N`; a hand-picked plural form; a language switch in code.
- A long dash in text; title case; "Are you sure?"; "OK".
- Two names for one thing; an internal term; an abbreviation the reader does not use.
- A raw `Intl` or `toLocaleString` call; two date formats in one list.
- A sentence as a placeholder or as a row label.
