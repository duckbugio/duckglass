# @duckbugio/glass-ui

The React kit of [duckglass](https://github.com/duckbugio/duckglass): tokens, styles,
components and native Liquid Glass hooks for Tauri apps on Apple devices, with a web
fallback for every piece. It imports no router and no data library.

```sh
npm install @duckbugio/glass-ui @duckbugio/glass-intl react react-dom
```

## Entries

Import from an entry, never from a deep path.

| Entry                   | Holds                                                                         |
| ----------------------- | ----------------------------------------------------------------------------- |
| `@duckbugio/glass-ui`     | primitives, controls, overlays, menus, lists, states, navigation              |
| `/page`                 | page frame, toolbar, search, header actions, detail sheet                     |
| `/filters`              | facets, filter strip, filter sheet, shortcuts                                 |
| `/settings`             | settings hub, rows, groups, sections and their layouts                        |
| `/native`               | native-glass hooks, for kit authors and rare app needs                        |
| `/markdown`             | `Markdown`, `CodeBlock` (peers: `react-markdown`, `remark-gfm`, `prismjs`)    |
| `/media`                | `MediaViewer`                                                                 |
| `/date-picker`          | `DatePicker` on the platform's own picker                                     |
| `/appearance`           | theme and Liquid Glass state on `useSyncExternalStore`                        |
| `/platform`, `/haptics` | device facts for the shell; haptics (`@tauri-apps/plugin-haptics` optional)   |
| `/styles.css`           | every kit style, light and dark                                               |
| `/scss`                 | Sass helpers for an app's own styles: `scroll-edge-*`, `divider-*`, `scale-*` |

## Setup

```tsx
import '@duckbugio/glass-ui/styles.css';
import {createIntl} from '@duckbugio/glass-intl';
import {LayoutMediaProvider, NavigationProvider, createNavigation} from '@duckbugio/glass-ui';
import {applyTheme, useResolvedTheme} from '@duckbugio/glass-ui/appearance';
import {useLayoutEffect} from 'react';

createIntl({languages: ['en', 'ru']}).setLanguage('en');

// `router` and `isPhone` are the app's own.
function Root() {
  const theme = useResolvedTheme();
  useLayoutEffect(() => void applyTheme(theme), [theme]);
  return (
    <NavigationProvider value={createNavigation((href, options) => router.navigate(href, options))}>
      <LayoutMediaProvider isMobileLayout={isPhone}>
        <App />
      </LayoutMediaProvider>
    </NavigationProvider>
  );
}
```

`glass-shell` does this for an app; the setup above is for a page without the shell.

- **Strings.** The kit registers its own strings (`glass.*` keys, en, ru, de, es, fr, pt) as
  library defaults; an app key of the same name wins.
- **Navigation.** Links and `navigate` go through `NavigationProvider`; without one the kit
  uses plain document navigation.
- **Theme.** `applyTheme` puts `dg-root` and `dg-root_theme_light|dark` on `<html>` and
  `<body>`. Brand is one input: `--dg-accent`.
- **Data.** Components take plain props (`loading`, `error`, `onRetry`, `hasMore`,
  `loadMore`); the app adapts its data library.

## What the app supplies

| Need                      | How                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Router                    | `NavigationProvider` / `createNavigation(navigate, open?)`                                                                                                     |
| Phone or wide layout      | `LayoutMediaProvider isMobileLayout`                                                                                                                           |
| Saved filter shortcuts    | `FilterShortcutStoreContext` with a `UseSavedShortcuts` hook                                                                                                   |
| Settings layer and opener | `SettingsLayerContext`, `SettingsOpenerContext`                                                                                                                |
| Page and sheet titles     | `HeaderTitleContext`, `SheetTitleContext`, `useHeaderTitle`                                                                                                    |
| Links inside Markdown     | `MarkdownLinkResolverContext`                                                                                                                                  |
| Avatar images             | `AvatarImageProvider` with a `UseAvatarImage` hook                                                                                                             |
| Product states            | slots: `TableSelection empty`, `AppStartupBoundary indicator` and `recoveryAction`, `RouteErrorPage error`, `ErrorBoundary onError`, `PullToRefresh indicator` |

## Gallery

`gallery/` at the repository root renders every component from the built kit, light and
dark, at any width:

```sh
npm run build -w @duckbugio/glass-ui
npm run dev -w @duckbugio/glass-gallery     # http://localhost:5180/?theme=dark
```

## Development

`npm test` (vitest, jsdom), `npm run lint` (tsc, the `glass-config` kit preset, stylelint),
`npm run build` (Vite library build of `src/entries/*` into one `dist/styles.css`, then
declarations from `tsc -p tsconfig.build.json`).

`test/imports.test.ts` keeps the boundary: no router, data, state or animation package in
`src` or the manifest; folders that share a name with a bundle are imported by their
`index`; stylesheets are imported by components, not by re-export modules (the library
build drops those).

## License

MIT
