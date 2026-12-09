# @duckbugio/glass-icons

One icon per meaning for [duckglass](https://github.com/duckbugio/duckglass): 24 px SVG artwork
on one grid and stroke, plus the SF Symbol a native surface falls back to. No icon library at
runtime; every icon is its own ESM module, so a bundler keeps only the ones used.

```sh
npm install @duckbugio/glass-icons
```

## API

```ts
import {defineIcon, icons, type GlassIcon} from '@duckbugio/glass-icons';

icons.create;   // {name: 'create', svg: '<svg …>', symbol: 'plus'}

export const invoice = defineIcon({
    name: 'invoice',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">…</svg>',
    symbol: 'doc.text',
});
```

- `GlassIcon = {name, svg, attrs, body, symbol}`: `svg` is a complete `<svg viewBox="0 0 24 24">`
  drawn with `currentColor`; `attrs` and `body` are its root attributes and inner shapes, so a
  renderer can build the `<svg>` element itself; `symbol` is an SF Symbol name or `''`.
  `splitSvg(svg)` splits any artwork the same way.
- Shared meanings: `create`, `search`, `filter`, `filterClear`, `settings`, `more`, `close`,
  `back`, `refresh`, `edit`, `delete`, `copy`, `share`, `open`. Other icons are named by drawing
  (`chevronDown`, `circleCheck`, `triangleAlert`, `users`…); `iconNames` lists them all.
- One icon as a module: `import close from '@duckbugio/glass-icons/icons/close'`.
- `defineIcon` validates an app's own icon (one 24 px `<svg>`, no scripts, a valid symbol name).

## Adding an icon

Put the drawing in `icons/<name>.svg` with the shared root element (see any existing file),
list it in `icons/icons.json` with its SF Symbol, and run `npm run build`. The build rejects
another grid or stroke and anything but plain shapes. Lucide drawings keep their name and are
credited in `NOTICE` (ISC).

A Lucide drawing is imported by name with its SF Symbol:

```sh
npm run icon:add -- bell bell                         # lucide-static 1.82.0
npm run icon:add -- bell bell --file ~/Downloads/bell.svg
```

The script takes the drawing from an installed `lucide-static` of the pinned version, else from
its jsDelivr copy, puts it on the shared root, lists it in `icons/icons.json`, credits it in
`NOTICE` and refuses a name already in `icons/`. Then run `npm run build`.
