# @duckbugio/glass-intl

A small i18n runtime with no dependencies: one dictionary registry, `{{param}}` interpolation,
plural forms through `Intl.PluralRules`, and dates, numbers and time zones on `Intl` with an
explicit display zone. Part of [duckglass](https://github.com/duckbugio/duckglass).

```sh
npm install @duckbugio/glass-intl
```

## Translations

```ts
import {createIntl, countText, t} from '@duckbugio/glass-intl';

const intl = createIntl({
  languages: ['en', 'ru'], // the first is the default and the fallback
  fallback: 'en',
  load: (lang) => import(`./locales/${lang}.ts`), // a dictionary or a module with a default one
  locales: {en: 'en-US', ru: 'ru-RU'}, // for dates and numbers; default: the language
});
await intl.prepare('ru'); // loads once; concurrent calls share the request
intl.setLanguage('ru'); // only a loaded language; throws otherwise

t('invoices.title'); // flat keys; a missing key falls back, then returns the key
t('greeting', {name: 'Ann'}); // 'Hello {{name}}'
countText('invoices.count', 3); // reads invoices.count.one / .few / .many / .other
```

- The registry and the display zone live on `globalThis` (`Symbol.for('duckglass.intl')`), so two
  loaded copies of the package (a linked checkout) share them.
- Without `load`, every configured language counts as loaded (an app that only uses library
  strings can switch). `register(lang, dictionary)` merges an app dictionary and marks the
  language loaded.
  `registerDefaults(lang, dictionary)` adds a library's keys (the kit's `glass.*`); an app key of
  the same name wins.
- A message is a string, plural forms (`{one, few, many, other, zero}`, chosen by `count`) or the
  legacy `[one, few, many, none]` tuple. `$t{key}` inserts another key. Results match
  `@gravity-ui/i18n` 1.x.
- `subscribe(listener)` hears language switches and dictionary changes; `getRevision()` grows
  with each, the snapshot for `useSyncExternalStore`. `getLanguage()`, `getLocale()`, `hasTranslation(key)`.
- `parseLanguage`, `normalizeLanguage`, `detectBrowserLanguage` map a locale tag to a supported
  language.
- `@duckbugio/glass-intl/testing`: `checkParity(dictionaries)` lists missing, extra, empty and
  parameter-mismatched keys across an app's languages.

## `/date`

All functions show the **display zone** (`setTimeZone` in `/timezone`; default: the device's).

| Function                                                      | Result                                                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `humanDateTime(value, {compact, relativeMinutes})`            | "just now", "5 min ago", "today at 15:17", "yesterday at 09:02", "26 November 2026 at 15:17"; compact: "26 Nov, 17:27"      |
| `clockTime(value)`                                            | "18:05"                                                                                                                     |
| `formatDate(value, locale?, options?)`, `formatDateTime(...)` | "26 November 2026", with time                                                                                               |
| `formatRange(from, to, locale?, options?)`                    | "Mar 3 – 5, 2026"                                                                                                           |
| `relativeTime(value, {now, locale})`                          | "in 3 days", "yesterday": hours under a day, calendar days in the display zone from a day on                                |
| `startOfDay(ms, zone?)`, `addDays(ms, days, zone?)`           | milliseconds; a calendar day is 23 or 25 h across DST                                                                       |
| `dateTime(input?, zone?)`                                     | an immutable `ZonedDateTime`: `format('YYYY-MM-DD HH:mm')`, `startOf`, `endOf`, `add`, `subtract`, `valueOf`, `toISOString` |
| `parseDateInput(input, zone?)`                                | milliseconds; `2026-03-08` and `2026-03-08T09:30` are wall times in the zone                                                |
| `dateFormatter(locale?, options?)`                            | a cached `Intl.DateTimeFormat` in the display zone                                                                          |
| `dayStart`                                                    | `{subscribe, getSnapshot}`: midnight of today, one timer per app                                                            |

Values are milliseconds, `Date` or strings. No `Temporal` and no polyfill: everything is
`Intl.DateTimeFormat` with an explicit `timeZone`.

## `/timezone`

`guessTimeZone()`, `isValidTimeZone(zone)`, `listTimeZones()`, `zoneOffset(ms, zone)` (minutes),
`getTimeZone()`, `setTimeZone(zone)` (unknown → `UTC`), `subscribeTimeZone(listener)`.

## `/number`

`formatNumber(value, locale?, options?)` (grouping, at most two fraction digits),
`formatCompactCount(count)` ("1.2k", "35m"), `getNumberFormatter(locale, options)`.
