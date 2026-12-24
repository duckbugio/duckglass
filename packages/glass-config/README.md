# @duckbugio/glass-config

Lint, format, TypeScript and browser targets for apps and kits built on
[duckglass](https://github.com/duckbugio/duckglass), with the kit's app guards as ESLint and
Stylelint rules.

```sh
npm install -D @duckbugio/glass-config eslint prettier stylelint typescript
```

## ESLint

```js
// eslint.config.js
import {app} from '@duckbugio/glass-config/eslint';

export default [{ignores: ['dist/**']}, ...app];
```

| Preset | Holds |
| --- | --- |
| `base` | JS and TypeScript rules (type-aware through the project service; `*.config.ts` files lint without types, so they need not be in a tsconfig), `react-hooks/rules-of-hooks`, import rules (`import/…` from eslint-plugin-import-x), JSDoc, Prettier, no `eslint-disable`, no `max-lines` in `**/locales/**` |
| `app` | `base` plus every `glass/*` guard and `react-hooks/exhaustive-deps` as an error (with `eslint-disable` banned, an effect that must not re-run on a value reads it through `useEffectEvent`) |
| `kit` | `base` plus `glass/no-foreign-ui`, `glass/no-dom-instanceof` and a ban on router, data and state libraries (`react-router*`, `@tanstack/react-query`, `effector*`, `lottie-web`, `bem-cn-lite`); the other guards are off, since the kit implements what they forbid. `exhaustive-deps` is off: the kit omits dependencies on purpose (effects keyed to a sheet's identity, refs passed as props) |
| `shell` | `kit` with `react-router*` allowed: for `@duckbugio/glass-shell`, the one package that owns routing |

Guards (`@duckbugio/glass-config/eslint-plugin`, prefix `glass/`):

| Rule | Rejects |
| --- | --- |
| `no-raw-controls` | `<button>`, `<input>` (except `type="file"` and `type="hidden"`), `<textarea>`, `<select>`, `<dialog>`, `<a>`, the landmarks `<header>`, `<nav>`, `<footer>`, `<aside>`, `<main>` and headings `<h1>`-`<h6>`, `onClick` and `onKeyDown` on any element, `createElement('button')` and the like, and `role` `button`, `dialog`, `alertdialog`, `tablist`, `tab`, `tabpanel`, `menu*`, `banner`; option `allow` (`'a'`, `'div[onClick]'`, `'role=tab'`) |
| `no-dom-instanceof` | `x instanceof HTMLElement` and other DOM classes (a class the file declares or imports itself is skipped): use `isElement`, `isHTMLTag`, `isSvg` |
| `no-platform-checks` | platform sources: `navigator.userAgent`, `.platform`, `.maxTouchPoints`…; `__TAURI__`, `__TAURI_INTERNALS__`; `@tauri-apps/plugin-os`; `matchMedia` on pointer, hover, width, orientation or display mode; `innerWidth < 768` and other window sizes compared with a number; platform-named imports (`isIPad`, `isTauri`…) from outside the kit, and own detectors (`function isIOS()`). The kit's API (`useLayoutMedia().isMobile`) is not a source |
| `no-foreign-ui` | `@gravity-ui/*`, `lucide-react`, `react-icons`, `@radix-ui/*`, `@mui/*` and other UI or icon kits; option `allow` |
| `no-navigation-handlers` | `popstate`, `hashchange`, `navigate` and touch listeners, `onpopstate`, JSX `onTouch*`; `history.back()`, `.pushState()`, `.replaceState()`, `.go()`; `navigation.navigate()`; `location.href =`, `window.location =`, `location.assign()`, `location.replace()` |
| `no-router-navigation` | `useNavigate`, `Link`, `NavLink`, `Navigate`, `redirect` from `react-router*` (`useParams`, `useLocation`, `useSearchParams` stay): move with `useNavigation().navigate`, `useLinkProps`, `Button href` |
| `no-inline-style` | a `style` prop on an element; only `--dg-fill-*` custom properties may be set inline |
| `no-literal-strings` | JSX text and string literals in `title`, `label`, `placeholder`, `description`, `text`, `aria-label`, `subtitle`, `message`, `caption` (props and object keys) with words in them; dictionary keys and punctuation pass; off in tests and `mock/` |
| `no-chrome-styles` | in inline styles and CSS strings: `position: 'fixed'` (objects, `el.style.position`, `style="…"` in HTML strings), `env(safe-area-inset-*)`, `100vw`/`100dvh` and viewport arithmetic, reads of `--dg-safe-*`, `--dg-nav-*`, `--dg-native-*`, raw colours on colour properties, `style.setProperty` and `style.cssText` |
| `no-dom-building` | `innerHTML`/`outerHTML` assignments, `insertAdjacentHTML`, `document.createElement`, `document.write`, `dangerouslySetInnerHTML` |
| `no-chrome-imports` | `@duckbugio/glass-native`, `@tauri-apps/api/window`, `/webview`, `/webviewWindow`, `@duckbugio/glass-ui/platform`: the kit and the shell own them; option `allow` |
| `no-kit-classes` | class strings and selectors with `g-*` (Gravity UI), `dg-*` (the kit) or `db-*` (DuckBug's former kit) classes |
| `no-kit-classname` | `className` or `style` on a component imported from `@duckbugio/glass-*` (`<Card className>`, `<Flex style>`): space it with its props or wrap it in an element of the app |
| `toolbar-children` | anything in the kit's `Toolbar` but `PageTabs`, `Filters`, `SearchField`, `ActionsMenu`, `SettingsButton`, `HelpButton`, `CreateButton` (inside conditions, fragments and `HeaderActionGroup` too) |

## Prettier

```json
{"prettier": "@duckbugio/glass-config/prettier"}
```

4 spaces, single quotes, no bracket spacing, width 100, trailing commas: the same output as
`@gravity-ui/prettier-config`.

## Stylelint

```js
// stylelint.config.mjs
export default {extends: ['@duckbugio/glass-config/stylelint']};   // or /stylelint/kit
```

SCSS syntax, the rules of `@gravity-ui/stylelint-config` and Prettier, and `glass/*` guards:

| Rule | Rejects | `app` | `kit` |
| --- | --- | --- | --- |
| `glass/no-raw-colors` | hex, `rgb()`, `hsl()`, `oklch()`…: colours come from `--dg-*` tokens (`url(#id)` is not a colour) | on | off |
| `glass/no-safe-area-env` | `env(safe-area-inset-*)` | on | off |
| `glass/no-viewport-arithmetic` | `100vw`, `100dvh` and other full-viewport sizes, viewport units inside `calc()`, `min()`, `max()`, `clamp()` | on | off |
| `glass/no-position-fixed` | `position: fixed` | on | off |
| `glass/no-kit-selectors` | selectors on `.g-*`, `.dg-*`, `.db-*` classes; in HTML, such classes in `class` attributes | on | off |
| `glass/no-kit-tokens` | `--g-*` and `--db-*` tokens; reads of `--dg-safe-*`, `--dg-nav-*`, `--dg-native-*`; declarations of `--dg-*` other than `--dg-accent` and `--dg-accent-dark` | on | off |
| `glass/no-raw-radius` | `border-radius` (and its corners) other than `var(--dg-radius-*)`, `0` or `50%` | on | off |
| `glass/no-chrome-offsets` | `z-index` above 1; in a `position: sticky`, `absolute` or `fixed` rule, `top`, `bottom`, `inset*`, `padding-block*`, `margin-block*` (and top/bottom) read from a custom property the stylesheet declares itself | on | off |
| `glass/no-spacing-only-classes` | in a `*.module.css`/`*.module.scss`, a rule whose own declarations pad or offset (`padding*`, `margin*`) with no layout of its own (`display`, grid, flex, gap, a size, `position`, a background, a border, `overflow`) | on | off |
| `glass/hover-in-hover-media` | `:hover` outside `@media (hover: hover)` | on | on |
| `glass/font-size-units` | font sizes, in `font-size` and the `font` shorthand, other than `px` or `--dg-type-*` tokens | on | on |

HTML files are parsed with `postcss-html`: `<style>` blocks and `style` attributes of `index.html`
get the same guards (`stylelint "src/**/*.scss" index.html`). A page with no style at all is not
seen by stylelint; `glass doctor` refuses any class, style, extra script or content in it.

## TypeScript

```json
{"extends": "@duckbugio/glass-config/tsconfig/app.json"}
```

`base.json` (strict, unused checks, bundler resolution, ES2022), `app.json` (DOM, React JSX,
no emit), `library.json` (NodeNext, declarations and source maps), `kit.json` (bundler
resolution, React JSX, declarations only: a kit bundles its JavaScript and CSS with Vite).

## Browserslist

`@duckbugio/glass-config/browserslist` exports the query list for tools that take it in code (the
Vite preset does). Browserslist only `extends` packages named `browserslist-config-*`, so a
`package.json` repeats the one query:

```json
{"browserslist": ["baseline widely available on 2025-01-01 with downstream"]}
```

## Vite

```ts
// vite.config.ts
import {glass} from '@duckbugio/glass-config/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import theme from './src/theme.json';

export default defineConfig({plugins: [react(), glass({theme})]});
```

`glass({theme, splash, textScale, port, dedupe})` dedupes the kit, React and the router to one copy,
builds for Safari 18 inside Tauri (`TAURI_ENV_PLATFORM`), serves on `port` (default 5173, the `devUrl` of `tauri dev`), adds the
Dynamic Type step to the iOS bundle (`textScale: 'ios'`) and puts two tags in `<head>` before the
first paint: `<style data-glass="canvas">` (the shell's canvas in both themes) and
`<script data-glass="theme">` (the theme class from the stored preference). `canvasColors(theme)`
returns the same pair. `splash: {svg, svgDark, width, height}` also keeps the launch screen's picture
on the page until the app renders, so the launch does not pass through an empty screen.

## glass doctor and glass native

```sh
npx glass doctor [--root dir] [--theme file] [--monorepo]  # exit 0 when every check passes
npx glass native [--root dir] [--theme file]   # write the theme into the native projects
```

`doctor` checks, by id:

| Check | Fails when |
| --- | --- |
| `versions` | `glass-shell`, `glass-ui`, `glass-icons`, `glass-intl` are not dependencies, `glass-config` not a devDependency, `glass-native` is listed directly, or the packages and the crate differ in version |
| `plugin`, `capability`, `macos-capability` | the plugin is not registered; `native-glass:default` does not reach the main window on every platform; the macOS window may not set its theme and background |
| `crates` | `Cargo.lock` takes `wry` or `tauri-plugin-native-glass` from anywhere but `git+https://github.com/duckbugio/duckglass` (a path passes only with `--monorepo`: the template inside this repository) |
| `window`, `ios-window` | the main window has no overlay titlebar; a window is transparent |
| `ios-*`, `accent-color`, `launch-background`, `launch-screen` | `UIRequiresFullScreen`, a missing iPad orientation or scene manifest, colour sets behind the theme, a launch screen without `LaunchBackground` |
| `index-html` | a kit class, a `<style>`, a stylesheet link, an inline style, a second script, content in `#root` or `<body>` beyond `#root`, `<noscript>` and the module script, a viewport without `viewport-fit=cover` |
| `foreign-ui` | `@gravity-ui/*`, `lucide-react`, `@mui/*`, `antd`, `@radix-ui/*`, `@headlessui/*` in `package.json` |
| `entry` | the module script does not call `createGlassApp`; nothing in `src` imports `@duckbugio/glass-ui/styles.css` and `@duckbugio/glass-shell/styles.css`; `frontendDist` is not `../dist` |
| `vite` | the Vite config does not use `glass()` or has `resolve.alias` |
| `lint-config` | ESLint does not spread `app` or ignores more than `dist`, `src-tauri`, `scripts`; stylelint does not extend the preset; `lint` does not run stylelint over `src/**/*.{css,scss}`; an `eslint-disable` or `stylelint-disable` in `src` |
| `copies` | a file or folder named `*native-glass*`, `*glass-sdk*` or `vendor*.js` outside `node_modules`; an app stylesheet styling `.dg-` or `.g-` classes |
| `skill` | `AGENTS.md` does not name the duckglass skill; `.claude/skills/duckglass` is missing or of another version than the packages (`--monorepo` accepts the repository's `skills/`) |

`native` reads `src/theme.json` (`{accent, accentDark}`) and writes the `AccentColor` and
`LaunchBackground` colour sets and the window `backgroundColor` in `tauri.conf.json`.

## Codemods

`codemods/apply.mjs` (bin `glass-codemod`) moves code from DuckBug's names to duckglass ones:
custom properties and classes (`codemods/tokens.json`, the table of section 6 of the
architecture), public component names and import specifiers (`codemods/names.json`).

```sh
npx glass-codemod [--tokens] [--classes] [--names] [--modules] [--dry] [--report] \
    [--exclude=<path>]... src
```

In scripts a class is renamed only where it is plainly a class: a name under the old kit's
namespaces (`classes.namespaces` in `tokens.json`: `db-`, `app-ui-`) or with a BEM element or
modifier, a dotted name in a selector call (`querySelector`, `closest`, `matches`), or any name
in a class context: right after a class attribute (`className=`, `wrapperClassName=`, `class:`)
or inside a still open class call (`cn(…)`, `clsx(…)`, `classList.add(…)`, `toHaveClass(…)`).
Code inside `${…}` stays code; a quoted word in it takes the template's context. A literal with
a `/` (a path, a URL, a MIME type) is left alone, and so is a plain word elsewhere
(`'markdown'`, `'section-header'`, `'.markdown'` as an extension): `--report` lists those as
`class (not renamed, check)` for review. Markdown
keeps its class words. A file under an `--exclude` path, or one that says `glass-codemod-ignore`
in a comment, is left as written: a name shared with the old kit by contract, such as the custom
properties a sandbox for stored user content reads.

With no map flag every map applies. `--report` lists each rename and marks names that two old
names collapse into (an alias declaration `--x: var(--x)` left by such a merge is removed).
`--kit` adds the rules used to extract the kit itself (DuckBug keeps its `--ui-*` family).
