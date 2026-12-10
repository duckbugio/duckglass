# duckglass app template

A complete Tauri 2 app on duckglass: web, macOS, iPhone, iPad and the foldable iPhone Duo from
one React tree. It uses only the packages' public entries. Start an app from it:

```sh
npx degit duckbugio/duckglass/templates/app#v0.1.13 my-app && cd my-app
npm install
npx glass init --name "My App" --id com.example.myapp   # every place the name and id live
npx degit duckbugio/duckglass/skills/duckglass#v0.1.13 .claude/skills/duckglass
npx glass native && npx glass doctor
```

`AGENTS.md` tells agents to use the `duckglass` skill and `design/`; keep it. Before the
release is on npm and tagged, `skills/duckglass/references/start-app.md` ("Before the
release") does the same from a checkout.

```sh
npm run dev                    # web, http://localhost:5173
npm run macos                  # macOS window on the dev server (tauri dev)
npm run macos:build            # src-tauri/target/debug/bundle/macos/Billing.app
npm run ios:sim                # build, install and launch on "iPhone 17"
npm run ios:sim -- --device "iPad Pro 13-inch (M5)"
npm run ios:sim -- --device "iPhone Duo"
npm run ios:sim -- --no-build  # reinstall the last build
npm run doctor                 # glass doctor: exit 0 when every check passes, 1 otherwise
npm run native                 # glass native: write src/theme.json into the native projects
npm run lint && npm test
```

`ios:sim` builds `dist` into the app (no dev server). `npx tauri ios dev` is the live-reload
alternative on one device.

In CI, install the skill at the kit's version before `glass doctor`: `.claude/skills` is
installed per checkout, and a repository that does not commit it fails the `skill` check.

```sh
version=$(node -p "require('./package.json').dependencies['@duckbugio/glass-ui']")
npx --yes degit "duckbugio/duckglass/skills/duckglass#v$version" .claude/skills/duckglass
npx glass doctor
```

## Layout

| Path | Holds |
| --- | --- |
| `src/main.tsx` | `createGlassApp({manifest, routes, theme, intl})` |
| `src/manifest.ts` | sections, tabs, sidebar, the settings layer, the session |
| `src/routes.tsx` | lazy pages and the standalone `/login` |
| `src/theme.json` | `{accent, accentDark}`: the one brand input (app, Vite preset, `glass native`) |
| `src/sections/invoices/` | list page, entity row, one items builder for the row and sheet menus, the record sheet (`defineSheet`) with an unsaved-changes guard, filters |
| `src/sections/settings/` | settings hub, detail pages, account, plan footer |
| `src/login/LoginPage.tsx` | standalone page in the shell's `StandalonePage` frame |
| `src/mock/` | `api.ts` (mock data, pages and latency), `scenario.ts`, `session.ts` (`useUser`, a sign-in that can fail) |
| `src/icons/` | the app's own icons (`defineIcon`), for meanings the kit's set lacks |
| `src/locales/` | `en.ts`, `ru.ts`; only language files (Vite makes a chunk of each) |
| `src-tauri/` | the Tauri app, capabilities, the overlay-titlebar window, `gen/apple` |
| `design/` | the duckscreen project config, complete: `screen.config.json`, `sections.json`, `scan.json`, `environment.md`, `decisions.md`, `anti-patterns.md`, `vocabulary.md`, `components.md`, `blueprints/`, and the reference captures in `references/` |

## Scenarios

`?scenario=loading|empty|filtered|error|no-access|locked|long|save-error` starts the mock data
in one state of the list (loading, empty collection, filtered zero, failed, no access, locked
feature), with long names, or with every change failing once (`save-error`), for the tab's
session; `?scenario=` returns to the normal data. A
native build has no address bar: `VITE_SCENARIO=empty npm run ios:sim` bakes one in.

## The plugin and the patched wry

`src-tauri/Cargo.toml` takes both crates from the release tag, equal to the npm version:

```toml
[dependencies]
tauri-plugin-native-glass = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.13" }

[patch.crates-io]
wry = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.13" }
```

Live native presentations need the patched wry; `glass doctor` checks that `Cargo.lock`
resolves wry and the plugin to duckglass's git source. Inside the duckglass repository
`templates/.cargo/config.toml` (outside this folder) patches both to the local crates, and the
repository runs `glass doctor --monorepo`, which accepts them.

## Theme and the first frame

`src/theme.json` is read three times: by the app (`createGlassApp({theme})`), by the Vite
preset `glass({theme})`, which puts the shell's canvas and the stored theme into `<head>` before
the first paint, and by `glass native`, which writes the iOS `AccentColor` (theme accent and
dark accent) and `LaunchBackground` colour sets and the window `backgroundColor` (the canvas:
light `#ecf1f2`, dark `#131b1c` for the template's green). Run `npm run native` after changing
the accent. `index.html` keeps no kit classes or colours: the preset owns them.

## Captures

`design/references/<blueprint>/<screen>-<device>-<theme>.png`, for example
`list-detail-sheet/list-closed-duo-dark.png`. Devices: `web`, `web-mobile`, `macos`, `iphone`,
`ipad`, `open-duo`, `half-open-duo`, `closed-duo`.
