# Icons

One meaning, one icon, on every surface, web and native.

## Where icons come from

Only `@duckbugio/glass-icons` and the app's own icons declared with `defineIcon`. Never
another icon package (lint: `glass/no-foreign-ui`), never an inline `<svg>` for a
meaning, never an emoji as an icon.

```ts
import {icons, defineIcon} from '@duckbugio/glass-icons';

icons.create;                       // a GlassIcon: {name, svg, attrs, body, symbol}
```

A `GlassIcon` is 24 px artwork on one grid and stroke, drawn with `currentColor`, plus
the SF Symbol a native surface falls back to. Every icon prop of the kit takes it
(`icon={icons.edit}`), and the kit reads the symbol from it: **an app never types an SF
Symbol name** and never passes a symbol prop.

| Shared meaning | Icon |
| --- | --- |
| Create | `icons.create` |
| Search | `icons.search` |
| All filters, clear filters | `icons.filter`, `icons.filterClear` |
| Settings | `icons.settings` |
| More ("…") | `icons.more` |
| Close, Back | `icons.close`, `icons.back` |
| Refresh | `icons.refresh` |
| Edit, Delete | `icons.edit`, `icons.delete` |
| Copy, Share, Open | `icons.copy`, `icons.share`, `icons.open` |

Other icons are named by their drawing (`icons.fileText`, `icons.users`,
`icons.circleCheck`, `icons.triangleAlert`); `iconNames` lists them all. Filter
meanings are `FILTER_ICONS` from `@duckbugio/glass-ui/filters`.

## One source per kind of thing

| Thing | Its one source |
| --- | --- |
| A kind or status of an entity | A map next to the entity, with its tone: `INVOICE_STATUS = {due: {icon, tone, label}, paid: {...}}` |
| An action of an entity | The entity's items builder (`icon` of each `MenuItem`) |
| A filter facet | The facet (`icon`), from `FILTER_ICONS` when the meaning is shared |
| A section | Its manifest entry (`SectionDef.icon`) |
| A page action | The toolbar component (`CreateButton`, `SettingsButton`, `ActionsMenu` have theirs) |

Add the entity's map before its first screen, then read it everywhere. A second place
that picks an icon for the same meaning is a bug.

## Surfaces that must agree

For each entity and each of its actions, the same icon on:

1. the row's leading mark and its primary button;
2. the row menu: "…" with a pointer, the long press, the native context menu;
3. the entity "…" menu in its sheet or page header, web and native;
4. header and toolbar actions;
5. filter pills and the filter sheet (facet icon on the trigger; option icons only when
   they tell options apart);
6. sidebar, drawer, dock, native tab bar;
7. empty states (the section icon);
8. notifications, badges, dashboard cards.

## Rules

- **Take the icon the action already has.** Find the action in an existing menu and use
  its icon; do not pick a new one for "the same thing here".
- **An icon earns its place by telling items apart.** The same icon on every row of a
  list or on every option of a filter says nothing: leave it out. The trigger keeps the
  one icon.
- **Every item of one menu has its own icon**; two items never share one. A choice with
  no obvious icon does not belong in the menu.
- **Tone follows meaning** (`components.md`, "Colour meaning"). An icon's colour is a
  text colour token (`--dg-text-danger`…); fills (`--dg-fill-*`) are for dots and
  charts, never for glyphs or text.
- **Status is never the icon's colour alone**: the mark has a tooltip or a word.
- **Size and stroke are the kit's.** Do not scale an icon with CSS, restroke it or put
  it in a coloured tile of your own.
- **Icon-only controls have a name** (`label`).

## Native surfaces

Native menus, the tab bar, the filter rail and bar buttons draw **our artwork**: the kit
rasterises the rendered SVG and passes it across. The SF Symbol of the `GlassIcon` is
the fallback the system draws when artwork cannot be passed. So web and native cannot
drift, as long as the icon comes from the item itself.

- Open the native menu and compare it with the web menu by eye before saying done.
  Reading the code does not count.
- A native item that shows a look-alike system symbol instead of the artwork is a kit
  gap: report it to duckglass with both captures (`native.md`). Do not swap the icon
  for one whose symbol "looks closer".

## Adding an icon

**To the app** (an icon only this product needs):

```ts
export const invoice = defineIcon({
    name: 'invoice',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">…</svg>',
    symbol: 'doc.text',
});
```

`defineIcon` validates it: one 24 px `<svg>`, no scripts, a valid symbol name. Keep the
shared grid and stroke (copy the root element above). Keep all the app's icons in one
module (`src/icons/index.ts`, as the template's `appIcons`), one export per meaning. Choose the symbol that means the same
thing, not the one that looks the same.

**To the kit** (a meaning other apps share): in the duckglass repository, in
`packages/glass-icons`:

```sh
npm run icon:add -- bell bell                           # Lucide drawing name, SF Symbol
npm run icon:add -- bell bell --file ~/Downloads/bell.svg
npm run build
```

It puts the drawing on the shared root, lists it in `icons/icons.json`, credits it in
`NOTICE` and refuses a name that exists. The build rejects another grid or stroke and
anything but plain shapes. This is a duckglass change with its own release, not a file
copied into the app.

## Must not

- Another icon library, a copied SVG file per component, an inline `<svg>` for a
  meaning that has an icon.
- Two icons for one meaning; one icon for two meanings in the same menu or list.
- A typed SF Symbol name anywhere in app code.
- The facet's icon copied onto each of its options; an icon repeated on every row.
- An icon coloured with a fill token or a literal colour.
- A different icon for the section in the sidebar, the dock and its empty state (it
  cannot happen while all three come from the manifest: do not pass your own).

## Acceptance

1. A table for the section's entity: one row per meaning, one column per surface above,
   no differing cell.
2. Each menu: no shared icon, no item without one.
3. On the iPhone simulator: the row's context menu and the sheet's "…" next to the web
   menus; each drawing compared. Gaps listed in the report.
4. The section icon is the same in sidebar, dock, native tab bar and empty state.
