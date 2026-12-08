# Start an app

A running, correctly configured app in one sitting. **Template only**: never a blank
Tauri project, never files taken from another product, never a kit package built from a
checkout.

```sh
npx degit duckbugio/duckglass/templates/app my-app
cd my-app && npm install
npx glass doctor
```

## What the template is

| Part | Holds |
| --- | --- |
| `src/main.tsx` | the two stylesheet imports and one `createGlassApp({...}).mount('#root')` |
| `src/manifest.ts` | `defineManifest`: groups, sections, home, account, signed-out redirect |
| `src/routes.tsx` | plain route objects with `manifest.route(...)` handles |
| `src/sections/*` | one folder per section: page, row, items builder, facets, sheets |
| `src/locales/<lang>.ts` | flat dictionaries, one per language |
| `src-tauri/` | Tauri config, capabilities, the iOS project |
| `design/` | the duckscreen project config, with reference captures |
| `eslint.config.js`, `stylelint.config.mjs`, `tsconfig.json` | the `app` presets of `@duckbug/glass-config` |

TODO(step4): confirm the exact file and folder names against `templates/app` once it is built.

The entry is the whole wiring; an app has no `Layout` component of its own:

```tsx
import '@duckbug/glass-ui/styles.css';
import '@duckbug/glass-shell/styles.css';
import {createGlassApp} from '@duckbug/glass-shell';

createGlassApp({
    manifest,
    routes,
    theme: {accent: '#2f6fed'},                 // optional accentDark
    intl: {languages: ['en', 'ru'], load: (lang) => import(`./locales/${lang}.ts`)},
    providers: ({children}) => <DataProvider>{children}</DataProvider>,   // the app's data layer
}).mount('#root');
```

## Make it yours

| Change | Where |
| --- | --- |
| App name | `manifest.app.name`; `productName` in `src-tauri/tauri.conf.json` |
| Bundle id | `identifier` in `tauri.conf.json`; TODO(step4): the iOS project file that repeats it |
| Brand colour | `theme.accent` (and `accentDark`) in `createGlassApp`. TODO(step4): how the template derives the `AccentColor` asset, the `index.html` canvas colours and the Tauri `backgroundColor` from it (`canvasColors(theme)`), and the command that regenerates them |
| Languages | `intl.languages` and one file per language in `src/locales` |
| Sections | replace the template's two sections by Recipe 2 of `SKILL.md`; keep one as a model until yours pass the audit |

Nothing else of the brand is set anywhere: no colour in CSS, no font size, no radius.

## Packages

```text
dependencies      @duckbug/glass-shell  @duckbug/glass-ui  @duckbug/glass-icons  @duckbug/glass-intl
                  react  react-dom  react-router (7)  @tauri-apps/api
devDependencies   @duckbug/glass-config  eslint  prettier  stylelint  typescript
```

- **One version for everything.** The npm packages, the crate and the skill share one
  `vX.Y.Z`. A mismatch between the JS side and the crate is a startup error naming both.
- The app does **not** depend on `@duckbug/glass-native`: it arrives through the kit and
  only the kit calls it.
- Optional peers only when used: `react-markdown`, `remark-gfm`, `prismjs` for
  `@duckbug/glass-ui/markdown`; `@tauri-apps/plugin-haptics` for haptics.
- Packages ship ESM, types and compiled CSS. There is no build step of the kit in the
  app, no alias to a checkout, no copied `styles.css`.

## Tauri side

`src-tauri/Cargo.toml`, with the tag equal to the npm version:

```toml
[dependencies]
tauri-plugin-native-glass = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.0" }

[patch.crates-io]
wry = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.0" }
```

```rust
tauri::Builder::default().plugin(tauri_plugin_native_glass::init())
```

| Setting | Value | Why |
| --- | --- | --- |
| The `wry` patch | the `[patch.crates-io]` lines above | A live native presentation renders app content in child web views; unpatched wry aborts the process on their first request. The plugin pins the Tauri and wry versions, so a wrong combination fails to resolve instead of crashing a user |
| Capability `native-glass:default` | `capabilities/default.json`, main window | Without it every native call is refused and the app silently shows the HTML presentation |
| `capabilities/macos-window.json` | `core:window:allow-set-theme`, `core:window:allow-set-background-color` | The shell syncs the window with the theme |
| `capabilities/mobile.json` | haptics | Optional; a no-op without the plugin |
| macOS window | `titleBarStyle: "Overlay"`, `hiddenTitle: true`, `decorations: true`, `acceptFirstMouse: true` | The shell draws the one drag region and the sidebar under the traffic lights |
| iOS project | opaque web view, no transparent window, resizable scenes (no `UIRequiresFullScreen`), launch screen in the canvas colour | Split view and the foldable need resizable scenes; a transparent window breaks the glass material |
| Toolchain | Xcode 26+, iOS and macOS 26+ for native presentation | Older systems and browsers get the HTML presentation of the same components |

Do not copy the plugin, its SDK or `crates/wry` into the app. Do not upgrade Tauri apart
from a duckglass release: each release names the one Tauri and wry version it supports.

## `index.html`

It holds the root node and the template's pre-paint block (the canvas class and the
two canvas colours, so the first frame matches the theme). Nothing else: no skeleton
markup, no kit class (`dg-*`), no class of another kit, no inline layout. Loading states
are kit components rendered by React; the splash is the shell's startup boundary
(`startup` option of `createGlassApp`). Stylelint lints `index.html`; `doctor` checks
its `class` attributes.

TODO(step4): paste the template's exact `index.html` head block here once it exists.

## `glass doctor`

Run it after install, after any change under `src-tauri`, after a version bump and
before saying "done".

| Check | Fails when |
| --- | --- |
| Versions | the `@duckbug/glass-*` packages differ from each other or from the crate tag |
| Capability | `native-glass:default` is missing on the main window |
| wry | `Cargo.lock` does not resolve `wry` to the patched source |
| Project settings | a window or iOS setting of the table above is off |
| `index.html` | it carries kit classes or classes of another UI kit |

TODO(step4): exact command name and flags, sample output, exit codes, and any check
added while building the template (copied kit files, the `glass()` Vite preset).

## Lint and tests

```js
// eslint.config.js
import {app} from '@duckbug/glass-config/eslint';
export default [{ignores: ['dist/**']}, ...app];
```

```js
// stylelint.config.mjs
export default {extends: ['@duckbug/glass-config/stylelint']};
```

`tsconfig.json` extends `@duckbug/glass-config/tsconfig/app.json`; `package.json` sets
`"prettier": "@duckbug/glass-config/prettier"`. Stylelint runs over `src/**/*.scss` and
`index.html`. A locale parity test calls `checkParity` from `@duckbug/glass-intl/testing`.

`react-hooks/exhaustive-deps` is an error in the `app` preset and cannot be waived: an
effect that must not re-run on a value reads it through `useEffectEvent`.

TODO(step4): the template's task names for lint, test, web, macOS and each simulator.

## Before the first screen

1. `doctor` passes. 2. The template runs on the web at 1280 and 390, on macOS and on
the iPhone simulator, and shows the three signs of a native launch
(`environment.md`). 3. `AGENTS.md` names this skill and `design/`. Only then change UI.
