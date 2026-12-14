# Theming: brand, themes, text size, accessibility

## Brand is one input

```ts
createGlassApp({theme: {accent: '#2f6fed', accentDark: '#7aa5ff'}, ...})
```

`accent` is the brand colour; `accentDark` is optional, for a brand colour too dark on
dark surfaces. From it the kit derives the whole ramp with `color-mix()`: accent text,
text on accent, solid and soft fills, the active filter tint, the focus ring, the
canvas tint. The shell sets it before first paint and passes the same colour to the
native tint, so tab selection, the filter rail, prominent native buttons, sheets,
pickers, menu checkmarks, the caret and alerts follow it.

The status colours are inputs of the same kind: `success`, `danger`, `warning` and `info`,
each with an optional `…Dark` (`successDark` and so on). By default they are iOS's system
colours (`#34c759` / `#30d158`, `#ff3b30` / `#ff453a`, `#ff9500` / `#ff9f0a`, `#007aff` /
`#0a84ff`), so marks, alerts, toasts and destructive items read as on iOS. An app that needs
its own sets only the ones it changes, in `src/theme.json`:

```json
{"accent": "#34c759", "success": "#1f8a70", "danger": "#e5484d", "dangerDark": "#ff6369"}
```

A colour given without its `…Dark` serves both appearances. Every tint is mixed from these:
the soft fills and lines, and the text tones, which the light theme deepens so they read on
white (`--dg-text-positive` is the success colour 80% with black); marks and fills use the
colour itself. The page canvas and the header's scroll-edge fade both follow the accent, so
the fade never shows a colour of its own.

One more choice sits beside it: `divider`, how rows are separated. `fade` (the default)
thins the hairline out at both ends; `plain` draws it flat from end to end
(`theme: {accent: '#305c41', divider: 'plain'}`). The whole app takes one; it is not
chosen per list.

Where a derived token is not the brand's colour (the active filter tint, accent text), the
app gives its own value in `tokens`, keyed without `--dg-`, with `tokensDark` over it on dark
surfaces:

```json
{"accent": "#9555f6", "tokens": {"filter-rail-accent": "#8839ed"}, "tokensDark": {"text-accent": "#b28cff"}}
```

Values are `#rrggbb` or `#rrggbbaa`. The accent, the status colours and the shell
measurements (`safe-*`, `nav-*`, `native-*`) cannot be set this way. The Vite preset applies
them before the first paint and `createGlassApp` keeps them current, over the kit's rules on
the root and on local `data-theme` surfaces (toasts, menus); `glass doctor` fails on a name that is
not a colour token the installed kit declares at theme level (a component's own token or a
size would take the value nowhere), so a rename in the kit shows up instead of doing nothing. Keep
the list short: each entry is a colour the accent no longer moves.

Those are the **only** brand settings. An app:

- never declares or overrides a `--dg-*` token in CSS (stylelint `glass/no-kit-tokens` allows
  only `--dg-accent` and `--dg-accent-dark`, and the shell sets those and the status colours:
  use `theme`, and `theme.tokens` for any other kit token);
- never styles a `dg-*` class or copies kit CSS (stylelint `glass/no-kit-selectors`);
- never writes a colour literal: no hex, `rgb()`, `hsl()`, `oklch()` (stylelint
  `glass/no-raw-colors`; ESLint `glass/no-chrome-styles` for inline styles);
- never sets `style.setProperty` on a kit variable.

A kit surface that looks wrong with your accent is a kit defect: report it with the
accent value and a capture in both themes.

## Colours in the app's own styles

An app's stylesheet is small: layout of its own content. When it needs a colour:

| Need | Token |
| --- | --- |
| Text | `--dg-text-primary`, `-secondary`, `-hint`, `-accent`, `-danger`, `-positive`, `-warning`, `-info`. The only text colours |
| A surface | `--dg-canvas` (page), `--dg-surface` (card), `--dg-surface-raised`, `--dg-border` |
| A row or control state | `--dg-interaction-hover`, `-selected`, `-pressed`, `-focus` |
| A dot, a chart series, an entity's own fill | `--dg-fill-accent`, `-danger`, `-positive`, `-warning`, `-info`, or a `color-mix()` of tokens |

- **Fills are fills, never text.** Text on a tinted fill is checked for contrast in
  both themes.
- An app may define fill colours for its own entities **from** `--dg-fill-*`; it never
  defines a new text colour.
- Meaning of colour: `components.md`, "Colour meaning".
- Prefer the component's prop (`Text color="secondary"`, `Label` tone, `Button tone`)
  to a token in CSS; most app code needs no colour at all.

## Light and dark

- The theme is `'system' | 'light' | 'dark'`, state in `@duckbugio/glass-ui/appearance`
  (`useAppearance`, `setTheme`, `setLiquidGlass`). The shell applies it: the class on
  `<html>` is copied into every native sheet document, the macOS window follows.
- A theme switch in settings calls `setTheme`; it does not add a class or a media
  query of its own.
- **Both themes are checked for every change.** Colours come from tokens, so a theme is
  never styled by hand; a `prefers-color-scheme` block in app CSS is a defect.
- The first frame matches the theme: the template's `index.html` pre-paint block and
  the Tauri `backgroundColor` carry the two canvas colours derived from the accent
  (`start-app.md`).

## Text size (Dynamic Type)

- Font sizes and line heights are plain `px` or `--dg-type-*` (body 17, callout 16,
  subhead 15, footnote 13, caption 12), never `rem` or `em` (stylelint
  `glass/font-size-units`). The iPhone scales them in WebKit; the iPad bundle scales
  them at build time through the `glass()` Vite preset.
- Prefer `Text variant` to a font size in CSS.
- **No fixed height around text.** Rows, buttons and cards grow with their text; use
  `min-height` with a token, never `height`, on anything that holds a label.
- Check the largest system text size: rows grow, nothing clips, titles do not overlap
  header controls.

## Motion and transparency

- **Reduce Motion**: the kit's transitions and motion drivers already stop. An app's
  own animation uses `--dg-transition` / `--dg-ease` and needs a
  `prefers-reduced-motion` branch. Decorative motion is not added at all.
- **Reduce Transparency**: glass falls back to the solid surface token. Do not add
  `backdrop-filter` or translucent backgrounds of your own.
- Surfaces that carry native controls are not animated from app CSS at all
  (`native.md`, `performance.md`).
- No large background blurs or diffuse shadows; structure is restrained surfaces and
  thin separators (`divider-*` mixins from `@duckbugio/glass-ui/scss`).

## Accessibility

- Every control has an accessible name; an icon-only control takes `label`.
- Focus is visible (the kit's ring, `--dg-interaction-focus`) and returns to the
  trigger when an overlay closes. Do not remove outlines.
- Targets are 44 pt on touch (`--dg-min-hit`).
- Status is never colour alone: pair it with an icon or a word.
- Loading regions carry `role="status"`, failures `role="alert"`.
- Hover-only actions are reachable on touch and by keyboard.
- Headings are real headings, lists are the kit's list components, links have `href`.
- Clickable surfaces use the kit's cursor through `Pressable`/`Button`; a `div` with
  `onClick` has no name, no focus and no keyboard.

## Fonts and art

The kit ships no font and no raster asset: text renders in the system font, which is
what native bars, menus and sheets use. An app's illustrations and logo are its own
files; the logo goes into `manifest.app.mark`. Do not add a web font for interface text
unless the owner asks: native surfaces will not follow it.

## Must not

- A colour literal; a `--dg-*` declaration; a rule on a `.dg-*` selector; an imported
  copy of the kit's stylesheet with edits.
- `:root { --dg-accent: … }` in app CSS (use `theme.accent`, which also tints native).
- A second accent for one section.
- `prefers-color-scheme` in app CSS; a theme class of the app's own.
- `rem`/`em` font sizes; `height` on a text container.
- `backdrop-filter`, a hand-written blur or gradient mask.

## Acceptance

1. Lint and stylelint pass with no waiver.
2. Light and dark at 1280 and 390: text on every tinted fill is readable.
3. The largest text size on the iPhone simulator: nothing clips or overlaps.
4. Reduce Motion and Reduce Transparency on: the screen still reads and works.
5. Native tint: tab selection, a filter pill, a menu checkmark and the caret in a field
   are the accent, in both themes.
6. Keyboard only, on the web: every control reached, focus visible, overlays return it.
