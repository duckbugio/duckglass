# Filters

Declared once per section, placed by the shell. Where the controls stand on each
device is in `chrome.md`; this file is the filter itself. The model is
`templates/app/src/sections/invoices/useInvoiceFacets.ts`.

## Anatomy

```tsx
import {useSearchParamsHref} from '@duckbugio/glass-shell';
import {useNavigation} from '@duckbugio/glass-ui';
import {FILTER_ICONS, type FilterFacet, Filters} from '@duckbugio/glass-ui/filters';

// The filters live in the URL (`/invoices?status=due,overdue&customer=…`): a filtered list
// is a link, and changing a filter replaces the entry.
const href = useSearchParamsHref();
const {navigate} = useNavigation();
const update = (updates: SearchParamsUpdate) => navigate(href(updates), {replace: true});

const facets: FilterFacet[] = [
    {id: 'status', label: t('filters.status'), icon: FILTER_ICONS.status,
     value: query.status, active: query.status.length > 0,
     options: STATUS_ORDER.map((value) => ({value, content: t(INVOICE_STATUS[value].label)})),
     onChange: (next) => update({status: joined(next)}), onClear: () => update({status: null})},
    {id: 'customer', label: t('filters.customer'), icon: FILTER_ICONS.people,
     value: query.customers, active: query.customers.length > 0,
     options: CUSTOMERS.map((name) => ({value: name, content: name})),
     onChange: (next) => update({customer: joined(next)}), onClear: () => update({customer: null}),
     searchable: true},
];

<Toolbar>
    <Filters facets={facets} onClear={clear} />
    ...
</Toolbar>
```

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Shortcuts (optional) | `FilterShortcuts` in `Filters leading` | Named snapshots of the filters; its trigger is always there |
| 2 | Facets | `Filters facets` | One pill per facet: the facet's icon, its label, a count when active |
| 3 | Filter body | Desktop: an anchored menu. Touch: `FilterSheet` | "All" first in its own group; options; extra conditions as a switch group; Clear in the sheet header, trailing |
| 4 | Date range | `FilterDateRange` | A period facet |

A facet: `id`, `label`, `icon`, `value: string[]`, `active`, `options`, `onChange`,
`onClear`; optional `selectionMode: 'single' | 'multiple'`, `searchable`, `loading`,
`count`, `emptyContent`, `footer`, `layout`.

## Rules

- **One declaration.** The section's facets are one list (a hook next to the section).
  `Filters` derives the strip, the overflow launcher, the active count, the native
  strip on iPhone, the rail on iPad and the sheets. Nothing about a filter is written
  per device.
- **A filter is a selection menu**: checkmarks, radio or checkbox semantics. Not an
  action menu (`menus.md`).
- **On touch every filter opens `FilterSheet`**, a single choice, a search and a date
  range included. `Filters` does it; do not open your own.
- **Facet icon** from `FILTER_ICONS` (`status`, `created`, `author`, `people`,
  `display`) or a `GlassIcon` of the app. The facet's icon stands on its trigger only;
  it is not copied onto its options.
- **A period of one month** is a single-choice facet with `layout: 'months'` and
  `YYYY-MM` options: the body is the year between two arrows and its twelve months,
  never a long list of months.
- **A fixed set of options gets icons.** Options of a set the app defines (statuses,
  kinds) lead with the mark their rows lead with, in its tone (`icon`, `color`).
- **Option icons only when they tell options apart**: statuses, kinds, people
  (`FilterPersonOption`). Options of one kind (customers, projects, sources) are plain
  words.
- **Active** selection uses the shared active tint (derived from the accent). Counts
  only on multi-select facets, through the pill's own count.
- **"All" is first**, in its own group. Extra conditions ("Only mine", "Include
  archived") are a switch group after the options.
- **Clear** is in the sheet header on the trailing edge, and `Filters onClear` clears
  everything. Clear returns to the first-visit view; controls highlight only
  differences from it.
- **State.** Filters and scope live in the URL (or the page's state when they need not
  be linkable); the facet's `value` is that state. **Opening a URL never writes saved
  filters**; repeating a choice does not add a Back step (replace, not push).
- **No options, no facet.** While options load: `loading` on the facet
  (`FilterOptionsSkeleton` in the body).
- **Saved filters** are `FilterShortcuts`; the app supplies the store through
  `FilterShortcutStoreContext` (a `UseSavedShortcuts` hook). Key the store by user if
  shortcuts are personal.

## Search is not a filter pill

`SearchField` is its own toolbar item (`chrome.md`). Debounce through
`DebouncedTextInput` semantics or the data layer; keep the typed value in the field
while results load.

## Filtered zero

When the filters match nothing, the list shows `EmptyState` with "nothing matches" and
one `Button` that resets the filters (calls the same clear). It is not the empty
collection state and never offers "create" (`states.md`).

## Devices

| Desktop web, macOS | Phone web | iPhone | iPad regular | iPhone Duo |
| --- | --- | --- | --- | --- |
| Leading strip; anchored menus; measured overflow into a "Filters" launcher | One scrolling row of 32 px pills, edge to edge, the inset inside the scroll; `FilterSheet` | One native strip; UIKit page sheet, compact to large | One native rail that scrolls as a whole; sheet | Closed: phone. Open: as iPad; the sheet clears the side bar |

The strip is all native or all web; a single pill never switches. That is the kit's
job: do not wrap, clip or transform the `Filters` element.

## Must not

- Page-owned pills, menus, selects or a filter drawer; a custom filter sheet.
- A `Select` above a list as its type filter when a facet is meant.
- Form-field borders in a toolbar.
- Facets declared in two places (one for desktop, one for the sheet).
- Clear under the options; a "Reset" button in the page body beside a working Clear.
- Writing filters to storage when a link opens.
- A count glued on in the label (`Status: 2`): the pill has a count slot.

## Acceptance

1. Each facet: open, choose, clear, with a pointer and on touch; focus returns to the
   trigger.
2. The strip scrolls to both screen edges; the first and last pill rest at the shared
   inset.
3. Narrow the desktop window: facets fold into the launcher one by one and the active
   count stays right.
4. Filtered zero offers a reset, and the reset returns the first-visit view.
5. Open a link with filter parameters, go back, open the section again: saved filters
   did not change.
6. Light and dark: the active tint is readable in both; on iPhone and iPad the native
   strip shows the same selection as the web one.
