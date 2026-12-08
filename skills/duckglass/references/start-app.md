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
| `src/routes.tsx` | plain route objects with `manifest.route(...)` handles; `React.lazy` pages |
| `src/theme.json` | `{accent, accentDark}`: the one brand input (app, Vite preset, `glass native`) |
| `src/sections/invoices/` | `InvoicesPage.tsx`, `InvoiceRow.tsx`, `useInvoiceActions.tsx` (the items builder), `useInvoiceFacets.ts`, `sheets.ts` + `InvoiceSheet.tsx`, `NewInvoiceDialog.tsx`, `InvoiceSettingsPage.tsx`, `invoiceStatus.tsx`, `data.ts`, `format.ts` |
| `src/sections/settings/` | `SettingsHubPage.tsx`, `SettingsDetailPage.tsx`, `AccountPage.tsx`, `PlanFooter.tsx`, `pages.ts` |
| `src/login/LoginPage.tsx` | the standalone sign-in |
| `src/mock/` | `api.ts` (mock data and latency), `scenario.ts`, `session.ts` |
| `src/locales/<lang>.ts` | flat dictionaries, one per language (`en.ts`, `ru.ts`); nothing else in the folder |
| `src/locales.test.ts` | locale parity |
| `scripts/ios-sim.mjs` | build, install and launch on one simulator |
| `src-tauri/` | `tauri.conf.json`, `Cargo.toml`, `capabilities/{default,macos-window,mobile}.json`, the iOS project in `gen/apple` |
| `design/` | the duckscreen project config (`screen.config.json`, `sections.json`), with reference captures in `references/` |
| `vite.config.ts` | `glass({theme})` from `@duckbug/glass-config/vite` |
| `eslint.config.js`, `stylelint.config.mjs`, `tsconfig.json` | the `app` presets of `@duckbug/glass-config` |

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
| Bundle id | `identifier` in `tauri.conf.json`; the iOS project repeats it: `bundleIdPrefix` and `PRODUCT_BUNDLE_IDENTIFIER` in `src-tauri/gen/apple/project.yml` and `PRODUCT_BUNDLE_IDENTIFIER` in `src-tauri/gen/apple/glass-app.xcodeproj/project.pbxproj` |
| Brand colour | `accent` and `accentDark` in `src/theme.json`, read by `createGlassApp({theme})`, by `glass({theme})` in `vite.config.ts` (the canvas in `<head>`) and by `npm run native` (`glass native`), which writes the iOS `AccentColor` (accent / dark accent), `LaunchBackground` and the window `backgroundColor` in `tauri.conf.json` from `canvasColors(theme)` (the template's green gives `#ecf1f2` / `#131b1c`). Run `npm run native` after changing the accent; `glass doctor` fails while they differ |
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

It holds the root node and nothing else: no skeleton markup, no kit class (`dg-*`), no
class of another kit, no colour, no inline layout. The pre-paint block (the canvas in
both themes and the stored theme class) is not in the file: the `glass()` Vite preset
puts `<style data-glass="canvas">` and `<script data-glass="theme">` into `<head>`, so
the first frame matches the theme. Loading states are kit components rendered by React;
the splash is the shell's startup boundary (`startup` option of `createGlassApp`).
Stylelint lints `index.html`; `doctor` checks its `class` attributes.

The template's head, as is:

```html
<head>
    <meta charset="UTF-8" />
    <meta
        name="viewport"
        content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"
    />
    <meta name="color-scheme" content="light dark" />
    <title>Billing</title>
</head>
```

The body is `<div id="root"></div>`, a `<noscript>` line and
`<script type="module" src="/src/main.tsx"></script>`.

## `glass doctor`

Run it after install, after any change under `src-tauri`, after a version bump and
before saying "done".

| Check | Fails when |
| --- | --- |
| `versions` | the `@duckbug/glass-*` packages differ from each other or from the crate tag |
| `plugin` | `tauri_plugin_native_glass::init()` is not registered |
| `capability` | `native-glass:default` is missing on the main window |
| `macos-capability` | the macOS window may not set its theme and background |
| `wry` | `Cargo.lock` does not resolve `wry` to the patched source |
| `window` | not an overlay titlebar with a hidden title and first-mouse clicks |
| `ios-scenes`, `ios-orientations`, `ios-scene-manifest` | `UIRequiresFullScreen` is set, iPad lacks an orientation, or the app is not on the scene lifecycle |
| `accent-color`, `launch-background`, `launch-screen` | the `AccentColor` or `LaunchBackground` colour set differs from the theme, or the launch screen does not paint `LaunchBackground` (fix: `npm run native`) |
| `index-html` | it carries kit classes or classes of another UI kit |

`npx glass doctor [--root <dir>] [--theme <file>]` (`npm run doctor` in the template);
`--theme` defaults to `src/theme.json`. Exit code 0 when every check passes, 1
otherwise. A check that does not apply prints `-`. On the template:

```text
✓ versions: one version: 0.1.0
✓ plugin: tauri_plugin_native_glass::init() is registered
✓ capability: native-glass:default is granted
✓ macos-capability: the macOS window may set its theme and background
✓ wry: wry 0.57.0 resolves to a path (the patched crate)
✓ window: overlay titlebar, hidden title, first-mouse clicks
✓ ios-scenes: no UIRequiresFullScreen
✓ ios-orientations: iPad allows every orientation
✓ ios-scene-manifest: the app uses the scene lifecycle
✓ accent-color: AccentColor.colorset matches the theme
✓ launch-background: LaunchBackground.colorset matches the theme
✓ launch-screen: the launch screen paints LaunchBackground
✓ index-html: index.html uses no kit or Gravity class

All checks passed
```

A failure prints `✗` and ends with `<n> problem(s)`. In the template the crate is a
path, so `wry` says "resolves to a path"; an app on the release tag resolves it to the
git source.

`npx glass native [--root <dir>] [--theme <file>]` writes the theme into the native
projects and prints `wrote <file>` per file, or `Up to date`.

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
`"prettier": "@duckbug/glass-config/prettier"` (without it a copy outside the monorepo formats with Prettier defaults and fails lint on every file). Stylelint runs over `src/**/*.{css,scss}` and
`index.html`. A locale parity test calls `checkParity` from `@duckbug/glass-intl/testing`.

`react-hooks/exhaustive-deps` is an error in the `app` preset and cannot be waived: an
effect that must not re-run on a value reads it through `useEffectEvent`.

| Task | Runs |
| --- | --- |
| `npm run lint` | `tsc -p tsconfig.json && eslint . && stylelint "src/**/*.{css,scss}" index.html --allow-empty-input` |
| `npm test` | `vitest run` (locale parity, the items builder) |
| `npm run dev` | web, `http://localhost:5173` |
| `npm run macos` | `tauri dev`: the macOS window on the dev server |
| `npm run macos:build` | `tauri build --debug --bundles app`: `src-tauri/target/debug/bundle/macos/Billing.app` |
| `npm run ios:sim` | build, install and launch on "iPhone 17" |
| `npm run ios:sim -- --device "iPad Pro 13-inch (M5)"` | the same on the iPad |
| `npm run ios:sim -- --device "iPhone Duo"` | the same on the iPhone Duo |
| `npm run ios:sim -- --no-build` | reinstall the last build |
| `npm run doctor`, `npm run native` | `glass doctor`, `glass native` |

## Before the first screen

1. `doctor` passes. 2. The template runs on the web at 1280 and 390, on macOS and on
the iPhone simulator, and shows the three signs of a native launch
(`environment.md`). 3. `AGENTS.md` names this skill and `design/`. Only then change UI.
