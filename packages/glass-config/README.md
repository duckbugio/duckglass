# @duckbug/glass-config

Lint, format, TypeScript and browser targets for apps and kits built on
[duckglass](https://github.com/duckbugio/duckglass), with the kit's app guards as ESLint and
Stylelint rules.

```sh
npm install -D @duckbug/glass-config eslint prettier stylelint typescript
```

## ESLint

```js
// eslint.config.js
import {app} from '@duckbug/glass-config/eslint';

export default [{ignores: ['dist/**']}, ...app];
```

| Preset | Holds |
| --- | --- |
| `base` | JS and TypeScript rules (type-aware through the project service), React hooks, import rules (`import/…` from eslint-plugin-import-x), JSDoc, Prettier, no `eslint-disable` |
| `app` | `base` plus every `glass/*` guard |
| `kit` | `base` plus `glass/no-foreign-ui`; the other guards are off, since the kit implements what they forbid |

Guards (`@duckbug/glass-config/eslint-plugin`, prefix `glass/`):

| Rule | Rejects |
| --- | --- |
| `no-raw-controls` | `<button>`, `<input>`, `<textarea>`, `<select>`, `<dialog>`, `<header>`, and `role` `button`, `dialog`, `alertdialog`, `tablist`, `tab`, `tabpanel`, `menu*`, `banner`; option `allow` |
| `no-dom-instanceof` | `x instanceof HTMLElement` and other DOM classes: use `isElement`, `isHTMLTag`, `isSvg` |
| `no-platform-checks` | `navigator.userAgent`, `.platform`, `.maxTouchPoints`…; names such as `isIPad`, `isMobile`, `isTauriShell`, `detectPlatform`; `@tauri-apps/plugin-os` |
| `no-foreign-ui` | `@gravity-ui/*`, `lucide-react`, `react-icons`, `@radix-ui/*`, `@mui/*` and other UI or icon kits; option `allow` |
| `no-navigation-handlers` | `popstate`, `hashchange` and touch listeners, `onpopstate`, JSX `onTouch*` |
| `no-chrome-styles` | `position: 'fixed'`, `env(safe-area-inset-*)` and viewport arithmetic in inline styles |

## Prettier

```json
{"prettier": "@duckbug/glass-config/prettier"}
```

4 spaces, single quotes, no bracket spacing, width 100, trailing commas: the same output as
`@gravity-ui/prettier-config`.

## Stylelint

```js
// stylelint.config.mjs
export default {extends: ['@duckbug/glass-config/stylelint']};   // or /stylelint/kit
```

SCSS syntax, the rules of `@gravity-ui/stylelint-config` and Prettier, and `glass/*` guards:

| Rule | Rejects | `app` | `kit` |
| --- | --- | --- | --- |
| `glass/no-raw-colors` | hex, `rgb()`, `hsl()`, `oklch()`…: colours come from `--dg-*` tokens | on | off |
| `glass/no-safe-area-env` | `env(safe-area-inset-*)` | on | off |
| `glass/no-viewport-arithmetic` | `100vw`, viewport units inside `calc()`, `min()`, `max()`, `clamp()` | on | off |
| `glass/no-position-fixed` | `position: fixed` | on | off |
| `glass/hover-in-hover-media` | `:hover` outside `@media (hover: hover)` | on | on |
| `glass/font-size-units` | font sizes other than `px` or `--dg-type-*` tokens | on | on |

## TypeScript

```json
{"extends": "@duckbug/glass-config/tsconfig/app.json"}
```

`base.json` (strict, unused checks, bundler resolution, ES2022), `app.json` (DOM, React JSX,
no emit), `library.json` (NodeNext, declarations and source maps).

## Browserslist

`@duckbug/glass-config/browserslist` exports the query list for tools that take it in code (the
Vite preset will). Browserslist only `extends` packages named `browserslist-config-*`, so a
`package.json` repeats the one query:

```json
{"browserslist": ["baseline widely available on 2025-01-01 with downstream"]}
```

## Vite

`@duckbug/glass-config/vite` exports `glass()`, the preset for Dynamic Type text scaling and the
pre-paint theme script. Not implemented yet: it throws until the template app lands.
