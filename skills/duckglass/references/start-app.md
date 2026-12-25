# Start an app

A running, correctly configured app in one sitting. **Template only**: never a blank
Tauri project, never files taken from another product, never a kit package built from a
checkout.

```sh
npx degit duckbugio/duckglass/templates/app#v0.1.41 my-app
cd my-app && npm install
npx glass init --name "My App" --id com.example.myapp
npx degit duckbugio/duckglass/skills/duckglass#v0.1.41 .claude/skills/duckglass
npx glass native && npx glass doctor
```

The tag is the version: the template, the skill, the npm packages and the crates all come
from one `vX.Y.Z`.

## What the template is

| Part | Holds |
| --- | --- |
| `src/main.tsx` | the two stylesheet imports and one `createGlassApp({...}).mount('#root')` |
| `src/manifest.ts` | `defineManifest`: groups, sections, home, account, signed-out redirect |
| `src/routes.tsx` | plain route objects with `manifest.route(...)` handles; `React.lazy` pages |
| `src/theme.json` | `{accent, accentDark}` and, when the app's differ from iOS's, the status colours `success`, `danger`, `warning`, `info` (each with `…Dark`), and `tokens`/`tokensDark` for a kit token whose derived colour is not the brand's: the one brand input (app, Vite preset, `glass native`) |
| `src/sections/invoices/` | `InvoicesPage.tsx`, `InvoiceRow.tsx`, `useInvoiceActions.tsx` (the items builder and `InvoiceActionsProvider`), `useInvoiceFacets.ts` (filters in the URL), `sheets.ts` + `InvoiceSheet.tsx` + `HistorySheet.tsx` (a sheet over a sheet), `NewInvoiceDialog.tsx`, `InvoiceSettingsPage.tsx`, `invoiceStatus.tsx`, `data.ts`, `format.ts` |
| `src/sections/settings/` | `SettingsHubPage.tsx`, `SettingsDetailPage.tsx` (notifications, billing details), `ProfilePage.tsx` (a form), `PreferencesPage.tsx` (language and appearance), `AccountPage.tsx`, `PlanFooter.tsx`, `pages.ts` |
| `src/login/LoginPage.tsx` | the standalone sign-in |
| `src/mock/` | `api.ts` (mock data, pages and latency), `scenario.ts`, `session.ts` (`useUser`, a sign-in that can fail) |
| `src/icons/` | the app's own icons (`defineIcon`), for meanings the kit's set lacks |
| `src/locales/<lang>.ts` | flat dictionaries, one per language (`en.ts`, `ru.ts`); nothing else in the folder |
| `src/locales.test.ts` | locale parity |
| `scripts/ios-sim.mjs` | build, install and launch on one simulator |
| `src-tauri/` | `tauri.conf.json`, `Cargo.toml`, `capabilities/{default,macos-window,mobile}.json`, the iOS project in `gen/apple` |
| `design/` | the duckscreen project config, complete (`screen.config.json`, `sections.json`, `scan.json`, `environment.md`, `decisions.md`, `anti-patterns.md`, `vocabulary.md`, `components.md`, `blueprints/`), with the template's reference captures in `references/`. `glass init` removes those and leaves a README that links them at the tag: the app's `design/references/` holds its own captures (`doctor` fails on a copied one) |
| `AGENTS.md`, `CLAUDE.md` | points agents at this skill and `design/`, the non-negotiable rules and the three gates; `CLAUDE.md` imports it |
| `vite.config.ts` | `glass({theme})` from `@duckbugio/glass-config/vite` |
| `eslint.config.js`, `stylelint.config.mjs`, `tsconfig.json` | the `app` presets of `@duckbugio/glass-config` |

The entry is the whole wiring; an app has no `Layout` component of its own:

```tsx
import '@duckbugio/glass-ui/styles.css';
import '@duckbugio/glass-shell/styles.css';
import {createGlassApp} from '@duckbugio/glass-shell';
import {manifest} from './manifest';
import {routes} from './routes';
import theme from './theme.json';               // {accent, accentDark}: also read by Vite and `glass native`

createGlassApp({
    manifest,
    routes,
    theme,
    intl: {
        languages: ['en', 'ru'],
        fallback: 'en',
        load: (language) => import(`./locales/${language}.ts`),
    },
    // providers: ({children}) => <DataProvider>{children}</DataProvider>,   // the app's data layer, when it has one
}).mount('#root');
```

## Make it yours

`npx glass init --name "My App" --id com.example.myapp` renames the app in every place
its name and bundle id live, and prints each file it wrote. The package, crate and Xcode
project take a slug of the name (`my-app`); a name with no Latin letters ("Квитно") needs
`--slug kvitno` (lower-case Latin letters, digits and dashes, starting with a letter). It
also deletes the template's captures from `design/references/` (they are the kit's
references, read at the tag) and writes that folder's README for the app's own:

| `glass init` rewrites | Where |
| --- | --- |
| Product name | `manifest.app.name` (the one source the screens read, `useManifest().app.name`); `productName`, `mainBinaryName` and the window `title` in `src-tauri/tauri.conf.json`; `<title>` and `<noscript>` in `index.html`; `name` in `design/screen.config.json`; `PRODUCT_NAME` of the iOS project |
| Bundle id | `identifier` in `tauri.conf.json`; `bundleIdPrefix` and `PRODUCT_BUNDLE_IDENTIFIER` in `src-tauri/gen/apple/project.yml` and the Xcode project |
| Package and crate | `name` in `package.json`; `[package] name`, `description` and `[lib] name` in `src-tauri/Cargo.toml` and the call in `src/main.rs`; the Xcode project, its folders and scheme (named after the crate; `scripts/ios-sim.mjs` reads the name from `project.yml`) |

The rest is yours to set:

| Change | Where |
| --- | --- |
| Brand colour | `accent` and `accentDark` in `src/theme.json`, read by `createGlassApp({theme})`, by `glass({theme})` in `vite.config.ts` (the canvas in `<head>`) and by `npm run native` (`glass native`), which writes the iOS `AccentColor` (accent / dark accent), `LaunchBackground` and the window `backgroundColor` in `tauri.conf.json` from `canvasColors(theme)` (the template's green gives `#ecf1f2` / `#131b1c`). Run `npm run native` after changing the accent; `glass doctor` fails while they differ |
| Languages | `intl.languages` and one file per language in `src/locales` |
| Sections | replace the template's two sections by Recipe 2 of `SKILL.md`; keep one as a model until yours pass the audit |

Nothing else of the brand is set anywhere: no colour in CSS, no font size, no radius.

## Before the release

Until `v0.1.0` is tagged and the packages are on npm, an app takes both from a duckglass
checkout. This is for trying the template before the release only; a released app never
does it.

```sh
cp -R <checkout>/templates/app my-app            # instead of degit
cd <checkout> && npm ci && npm run build && node scripts/pack.mjs ../packs --app <my-app>
cd <my-app> && npm install                       # the six packages from the tarballs
cp -R <checkout>/skills/duckglass .claude/skills/duckglass
```

`scripts/pack.mjs --app` points `dependencies`, `devDependencies` and `overrides` at the
tarballs. For the crates, add `<my-app>/.cargo/config.toml` (the same lines the
repository keeps in `templates/.cargo/config.toml`):

```toml
[patch.crates-io]
wry = { path = "<checkout>/crates/wry" }

[patch."https://github.com/duckbugio/duckglass"]
tauri-plugin-native-glass = { path = "<checkout>/crates/tauri-plugin-native-glass" }
```

Cargo then resolves both to the checkout without fetching the tag, and `glass doctor`
needs `--local-crates` to accept them (only the crates check is relaxed).

The tarballs and the paths are for one machine. Never commit a `package-lock.json` that
points at them, nor a `.cargo/config.toml` with a local path, to a branch CI installs:
`npm ci` checks the tarballs' integrity, and a rebuilt pack changes it. CI installs either
the registry versions (`"@duckbugio/glass-ui": "0.1.0"`) with the crate's git tag, or, before
the release, the release tag (or a pinned commit) of duckglass it checks out and packs
itself. A way that keeps `package.json` at `0.1.0` throughout: commit the lock without the
`@duckbugio/*` entries, and install with `npm install --no-save <the six tarballs>` while the
packs exist, `npm ci` once the lock has the registry entries. After the publish, one
`npm install` writes those entries; commit the lock. After the release: delete `.cargo/`, set the
five `@duckbugio/glass-*` versions back to `0.1.0`, remove `overrides`, `npm install`, and
`npx glass doctor` without the flag.

## Packages

```text
dependencies      @duckbugio/glass-shell  @duckbugio/glass-ui  @duckbugio/glass-icons  @duckbugio/glass-intl
                  react  react-dom  react-router (7)  @tauri-apps/api
devDependencies   @duckbugio/glass-config  eslint  prettier  stylelint  typescript
```

- **One version for everything.** The npm packages, the crate and the skill share one
  `vX.Y.Z`. A mismatch between the JS side and the crate is a startup error naming both.
- The app does **not** depend on `@duckbugio/glass-native`: it arrives through the kit and
  only the kit calls it.
- Optional peers only when used: `react-markdown`, `remark-gfm`, `prismjs` for
  `@duckbugio/glass-ui/markdown`; `@tauri-apps/plugin-haptics` for haptics.
- Packages ship ESM, types and compiled CSS. There is no build step of the kit in the
  app, no alias to a checkout, no copied `styles.css`.

## Tauri side

`src-tauri/Cargo.toml`, with the tag equal to the npm version:

```toml
[dependencies]
tauri-plugin-native-glass = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.41" }

[patch.crates-io]
wry = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.41" }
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
| `versions` | the `@duckbugio/glass-*` packages differ from each other or from the crate tag |
| `plugin` | `tauri_plugin_native_glass::init()` is not registered |
| `capability` | `native-glass:default` is missing on the main window |
| `macos-capability` | the macOS window may not set its theme and background |
| `wry` | `Cargo.lock` does not resolve `wry` to the patched source |
| `window` | not an overlay titlebar with a hidden title and first-mouse clicks |
| `ios-scenes`, `ios-orientations`, `ios-scene-manifest` | `UIRequiresFullScreen` is set, iPad lacks an orientation, or the app is not on the scene lifecycle |
| `ios-info-plist` | the generated `Info.plist` is older than `project.yml` (no scene manifest): the build runs the legacy lifecycle, and the open iPhone Duo gets a top status bar instead of its vertical bar (fix: `xcodegen generate` in `src-tauri/gen/apple`) |
| `accent-color`, `launch-background`, `launch-screen` | the `AccentColor` or `LaunchBackground` colour set differs from the theme, or the launch screen does not paint `LaunchBackground` (fix: `npm run native`) |
| `index-html` | it carries kit classes or classes of another UI kit |
| `local-kit` | `src/ui`, `src/components`, `src/shared/ui` or `src/common/ui` exists |
| `kit-todos` | a route's page file carries a `TODO(duckglass)` (the others are listed) |
| `skill` | `AGENTS.md` does not name the duckglass skill, or `.claude/skills/duckglass` is missing (in CI install it first, see "In CI") or of another version than the packages |
| `references` | a file in `design/references` is byte-identical to a template capture |
| `row-menus` | never fails: lists each row file (`*Row.tsx`) or list whose rows open a record that renders a `RecordItem` without a `RowActionsMenu` (an entity's row needs one; a read-only record may not) |

`npx glass doctor [--root <dir>] [--theme <file>] [--local-crates]` (`npm run doctor` in the template);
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
✓ ios-info-plist: Info.plist carries the scene manifest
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

### In CI

In CI, install the skill at the kit's version before `glass doctor`: `.claude/skills` is
installed per checkout, and a repository that does not commit it fails the `skill` check.

```sh
version=$(node -p "require('./package.json').dependencies['@duckbugio/glass-ui']")
npx --yes degit "duckbugio/duckglass/skills/duckglass#v$version" .claude/skills/duckglass
npx glass doctor
```

## Lint and tests

```js
// eslint.config.js
import {app} from '@duckbugio/glass-config/eslint';
export default [{ignores: ['dist/**', 'src-tauri/**', 'scripts/**']}, ...app];
```

```js
// stylelint.config.mjs
export default {extends: ['@duckbugio/glass-config/stylelint']};
```

`tsconfig.json` extends `@duckbugio/glass-config/tsconfig/app.json`; `package.json` sets
`"prettier": "@duckbugio/glass-config/prettier"` (without it a copy outside the monorepo formats with Prettier defaults and fails lint on every file). Stylelint runs over `src/**/*.{css,scss}` and
`index.html`. A locale parity test calls `checkParity` from `@duckbugio/glass-intl/testing`.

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

## Adding to the app

- **Styles.** The template has no stylesheet: the kit and the shell draw every surface.
  When a section needs layout of its own content, it gets one `.scss` next to it
  (`src/sections/<id>/<id>.scss`), with layout only and colours only from tokens
  (`theming.md`, "Colours in the app's own styles"). No chrome (radius, offsets, glass,
  shadows of the kit's surfaces): the stylelint preset refuses it.
- **A language.** Add `src/locales/<code>.ts` with every key of `en.ts`, and the code to
  `intl.languages` in `src/main.tsx`. `src/locales.test.ts` (`checkParity`) fails until
  the keys and their parameters match. The Preferences page lists it by itself.
- **An icon.** Only for a meaning the kit's set lacks: a `defineIcon` export in
  `src/icons/index.ts` (`icons.md`, "Adding an icon"). `design/screen.config.json`
  already lists `src/icons` in `icons.importPrefixes`, so the icon audit sees it.
- **Data the mock does not model.** Replace `src/mock/api.ts` (and `session.ts`) with the
  real client; keep the hooks of `src/sections/<id>/data.ts` and their shapes, so no
  screen changes. Each `?scenario=` becomes a state the real data reaches; drop
  `scenario.ts` when the last one is gone.

## Before the first screen

1. `doctor` passes. 2. The template runs on the web at 1280 and 390, on macOS and on
the iPhone simulator, and shows the three signs of a native launch
(`environment.md`). 3. `AGENTS.md` names this skill and `design/`. Only then change UI.
