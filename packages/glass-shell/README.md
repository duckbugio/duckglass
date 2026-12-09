# @duckbugio/glass-shell

The app shell of [duckglass](https://github.com/duckbugio/duckglass): an app is a manifest
and react-router routes; the shell draws the chrome of every device from them (macOS
titlebar and resizable sidebar, iPhone header, tab bar, drawer and interactive Back swipe,
iPad sidebar and page sheets, web) and owns the providers around the pages.

```tsx
import '@duckbugio/glass-ui/styles.css';
import '@duckbugio/glass-shell/styles.css';
import {createGlassApp} from '@duckbugio/glass-shell';

createGlassApp({
    manifest,                                   // sections, groups, home, account
    routes,                                     // route objects with glassRoute() handles
    theme: {accent: '#2f6fed'},
    intl: {languages: ['en', 'ru'], load: (lang) => import(`./locales/${lang}.ts`)},
    providers: ({children}) => <QueryProvider>{children}</QueryProvider>,
}).mount('#root');
```

- `glassRoute({section, title?, parent?, layout?, sheets?})` is a route's `handle`. A route
  with `parent` shows Back and reveals the parent under the edge swipe.
- `defineSheet({param, size, load, title?})` and `useSheet(sheet)` open a record in a sheet
  addressed by a query parameter (`/invoices?invoice=42`) over the page it came from.
- A `SettingsButton` opens its route as a settings layer over the page.
- Manifest fields the shell calls as hooks are named `use*` (`useBadge`, `useVisible`,
  `useSignedOut`, `usePending`, `useAvatar`, `useSubtitle`, `useMenu`, `startup.useReady`),
  so `rules-of-hooks` checks them: `useBadge: () => useDueCount()`.
- `createGlassRoutes(config)` is the route table `createGlassApp` uses, for tests and apps
  that build their own router.

The app to copy is the template (`templates/app`, `npx degit duckbugio/duckglass/templates/app`).
`test/fixtures/billing` is a small two-section app the shell's tests mount; it is a fixture
(English literals, settings rows as list rows), not a model. The full contract is in
`docs/ARCHITECTURE.md`, section 4.
