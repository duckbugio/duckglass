# The shell contract: manifest, routes, sheets

Everything is imported from `@duckbugio/glass-shell`. The model is the template's
`templates/app/src/manifest.ts`, `routes.tsx` and `sections/invoices/sheets.ts`.

## Who owns what

| The app supplies | The shell owns |
| --- | --- |
| manifest, routes, sheets, locale files, accent colour | every pixel of chrome and its native presentation |
| page content inside `Page` | safe areas, keyboard, dock clearance, side-bar insets, scroll-edge fades |
| data layer and auth (`providers`, `signedOut`) | Back, edge swipe, drawer reveal, tab re-tap, scroll restore |
| entity rows, items builders, facets | where filters, search and actions stand per device |
| | route loading fallback and error page, document and window title, toasts, overlay stack |

Top bar, bottom navigation, sidebar, drawer and window titlebar are **not exported**.
The only way to get chrome is `createGlassApp` with a manifest.

## Manifest

```ts
export const manifest = defineManifest({
    app: {name: 'Billing'},                       // sidebar header, window title; optional mark
    groups: [{id: 'main'}],                       // order = sidebar order; one group = one dock
    sections: [
        {
            id: 'invoices',
            group: 'main',
            title: () => t('invoices.title'),     // plain function, called at render
            path: '/invoices',                    // a real href
            icon: icons.fileText,                 // GlassIcon: artwork + SF Symbol
            useBadge: () => useDueCount(),        // hook
        },
        {id: 'settings', group: 'main', title: () => t('settings.title'), path: '/settings',
         icon: icons.settings, dockSearch: false},
    ],
    home: 'invoices',                             // section opened at '/'
    account: {title: () => t('account.title'), useAvatar: () => ({name}), path: '/account',
              useSubtitle: () => email, useMenu: () => items},
    signedOut: {useSignedOut, redirect: (returnTo) => `/login?returnTo=${encodeURIComponent(returnTo)}`},
});
```

Derived from this list and written nowhere else: sidebar, drawer, dock groups and order,
native tab artwork, active highlight, the section icon of `EmptyState`, the root title,
and "a root shows Menu, a child shows Back".

| Field | Rule |
| --- | --- |
| `groups` | A group is a dock on a phone. Order equals sidebar order. A dock with one item is not rendered: do not make a group for one section unless that is wanted |
| `SectionDef.title`, `AccountSlot.title`, `signedOut.redirect`, `match` | Plain functions. No hooks inside. `title` returns `t(...)` so the language can change |
| `useBadge`, `useVisible`, `usePath`, `app.useSubtitle`, `useAvatar`, `useSubtitle`, `useMenu`, `useSignedOut`, `usePending`, `startup.useReady`, `startup.usePending` | Called as hooks, once per render by the shell: hooks are allowed only in these. Keep them cheap and subscribed to a store, not fetching |
| `useVisible` | Hides the section's entries in sidebar, drawer and dock. **It does not guard the route**: the app redirects or renders its own "no access" state |
| `dockSearch: false` | For a section with no `SearchField`: the phone keeps no search circle beside the tab bar |
| `match` | Only when "pathname starts with `path`" is wrong |
| `usePath` | A section under runtime state (`/orgs/:orgId/chats`): `path` is then the route pattern, which decides membership, and `usePath` gives the href every link uses (sidebar, dock, `/` redirect, "Go home"). It runs on every screen, the error page included, outside `inRouter`: read the app's stores only. Sections are matched in manifest order and a pattern covers everything below it, so a broader pattern (`/orgs/:orgId`) comes after the narrower ones (`/orgs/:orgId/chats`) or gets a `match`. Development builds throw on a pattern `path` without `usePath` |
| `account` | The avatar entry closing the first group; `path` is the account's settings hub; `useMenu` is the desktop sidebar popup (`MenuItem[]`); `menu` is a component of the app's own above those items, in the popup and the phone's account sheet, for what a flat list cannot hold (a switcher with pictures and drag sorting). It is mounted only while the popup is open and gets `close`; a dialog it opens keeps its state in an app store, since the popup closes on the press that opens it |
| `signedOut.usePending` | While truthy the shell keeps the URL and shows the loading fallback (session restore) |
| `sidebarFooter` | A rare desktop extra (a plan line). Not a place for navigation |
| `overlay` | Floating UI over every signed-in screen (a call pill, a mini player): it stays put while Back or the drawer moves the page, sits above the web dock and below the drawer and sheets. The iPhone's native tab bar and header are above every web layer, so it keeps inside `insets`. It gets `content` (the content rect) and `insets` (what the header, dock and safe areas cover) and places itself from them: no shell selectors, no `position: fixed`. The layer lets presses through; the app's controls set `pointer-events: auto` |
| `app.useSubtitle` | A live part of the window and document title after the app's name (the current organisation) |

`defineManifest` returns the manifest plus `manifest.route(handle)`, typed on the
section ids: a misspelt section or `home` fails to compile. In development it throws on
a duplicate section id or an undeclared group. Always use `manifest.route`, not the
untyped `glassRoute`.

## Routes

```tsx
export const routes: GlassRouteObject[] = [
    {path: 'invoices', element: <InvoicesPage />,
     handle: manifest.route({section: 'invoices', sheets: [invoiceSheet]})},
    {path: 'settings', element: <SettingsHubPage />, handle: manifest.route({section: 'settings'})},
    {path: 'settings/:page', element: <SettingsDetailPage />,
     handle: manifest.route({section: 'settings', title: ({params}) => pageTitle(params.page),
                             parent: () => '/settings'})},
    {path: 'account', element: <AccountPage />, handle: manifest.route({section: ACCOUNT_ID})},
    {path: 'login', element: <LoginPage />, handle: manifest.route({layout: 'standalone'})},
];
```

| Handle field | Meaning |
| --- | --- |
| `section` | The manifest section the route belongs to; `ACCOUNT_ID` for account routes; none for a standalone route |
| `title(match)` | Default: the section title, also when the function returns `undefined`. A plain function |
| `parent(match)` | Makes the route nested: Back and the edge swipe go there and reveal that screen underneath. Returning `null` makes this match a root. No other file knows about Back |
| `layout: 'standalone'` | No chrome: sign-in, a result page, an invitation |
| `layout: 'immersive'` | A screen that is one surface of its own (a conversation thread): header and Back stay on every device, the phone's dock goes, the page fills the content area and owns its scroll down to the bottom edge, clearing the safe area itself. Child routes inherit it |
| `layer: 'settings'` | The route opens as a compact layer over the page that opened it (below). A function of the match (`layer: (match) => …`) makes it a layer only for some addresses, such as `?tab=settings` of one page; a child route whose function gives nothing falls back to its ancestors' |
| `layer: 'detail'` | A record of a list (an error, a card) opens as a full layer over the list, which stays mounted with its scroll (below) |
| `sheets` | The sheets this route accepts |

- A route **without** `parent` is a root: Menu, no Back. **With** it: Back, no Menu.
  Never both, and never a Back button drawn by a page.
- `section`, `layout` and `layer` are inherited from the nearest ancestor route;
  `sheets` add up along the match. A parent route can carry them for its children.
- **Plain route objects only**: `path`, `index`, `element` or `Component`, `handle`,
  `children`. The shell renders them with `useRoutes`, so `lazy`, `loader`, `action`,
  `errorElement`, `ErrorBoundary`, `shouldRevalidate` and `HydrateFallback` would be
  ignored; `createGlassRoutes` throws on them. Split code with `React.lazy` in
  `element`; load data in the app's data layer.
- Reading the URL (`useParams`, `useSearchParams`) from react-router is fine. Moving is
  the kit's job (next section).

## Navigation from app code

| Need | Use |
| --- | --- |
| A link (row, button, text) | `useSpaLinkProps()` from the shell: `<SettingsRow {...link('/settings/billing')} />`; or `href` on `Button`, `Link`, `SettingsRow` |
| Go somewhere after an action | `useNavigation().navigate(href, {replace})` from `@duckbugio/glass-ui` |
| A link that changes query parameters | `useSearchParamsHref()`, `buildSearchParamsHref()` |
| Open, link or close a sheet | `useSheet(sheet).open(id)`, `.link(id)`, `.close()` |

Navigation items are real links: Cmd/Ctrl+click opens a new tab. Never `onClick`
navigation without an `href`. **Inside a sheet or a settings layer never use
react-router's `useNavigate` or `<Link>`**: the layer has its own navigation provider
(moves replace within the layer so one Back leaves it) and a native sheet is another
document; the router's own hooks bypass both.

## Sheets

A record opens in a sheet over its list, **addressed by a query parameter**, so the page
beneath keeps its header, Menu and scroll.

```ts
export const invoiceSheet = defineSheet({
    param: 'invoice',                     // /invoices?invoice=1042
    size: 'compact',                      // 'wide' (default) | 'compact'
    scroll: 'own',                        // the sheet scrolls its groups; its footer stays
    load: () => import('./InvoiceSheet'), // default export: (props: SheetProps) => JSX
    title: (id) => t('invoice.title', {id}),
});
```

```tsx
const sheet = useSheet(invoiceSheet);
<RecordList
    items={list.invoices}
    rowLink={(invoice) => sheet.link(invoice.id)}   // every row a real link
    activeId={sheet.id}                             // the open record is marked
    ...
/>

export default function InvoiceSheet({id, close}: SheetProps) {
    useSheetHeader(invoice ? {title, subtitle, actions: <ActionsMenu ... />} : null);
    ...
}
```

- **Size.** `wide` for content records (a log, a document, a long read); `compact` for
  forms and short records. Details in `sheets.md`.
- **Scroll.** Content is wrapped in the shell's `ScrollArea` + `PageContent`. Only a
  sheet that lays out its own regions says `scroll: 'own'`.
- **List each sheet on its route** (`sheets: [invoiceSheet]`); a parent route's list
  covers its children. `useSheet` warns in development when the live route does not
  list the sheet; two sheets with one parameter on a route chain throw; so does a
  parameter the screen already uses.
- Close goes back when the sheet was opened in place and replaces on a cold deep link.
- Memoise what you pass to `useSheetHeader`, or pass primitives: a new object every
  render re-renders the layer.
- Short forms and confirmations are not `defineSheet` sheets: they are `Dialog` /
  `ConfirmDialog` opened by state.

## Settings layer

Settings that belong to a page open over it:

```tsx
{path: 'invoices/settings/:page?', element: <InvoiceSettingsPage />,
 handle: manifest.route({section: 'invoices', layer: 'settings', parent: () => '/invoices',
                         title: ({params}) => settingsTitle(params.page)})}
// in the page toolbar
<SettingsButton label={t('invoices.settings')} href="/invoices/settings" />
```

The gear opens the route as a compact layer; links inside stay in the layer; one Back
or close leaves it. A cold link opens it over `parent`.

- Code that navigates itself (`setSearchParams`, `navigate`) passes the options through
  `useSettingsLayerNavigation()` (from `@duckbugio/glass-shell`) with the target href:
  `setParams(next, layerNavigation(href))`. Inside a layer, to another layer route, it stays
  in the layer; anywhere else it is a plain navigation.
- A page that opens a layer on a query of its own address (`?tab=settings`) renders twice:
  under the layer and inside it. `useContext(SettingsBackgroundContext)` (from
  `@duckbugio/glass-ui/page`) is `true` for the copy underneath, which skips work only the
  visible copy needs.

## Detail layer

A list opens one of its records over itself; the record's page names the layer:

```tsx
{path: 'board/cards/:id', element: <CardPage />,
 handle: manifest.route({section: 'board', layer: 'detail', parent: () => '/board'})}
// in the list
const open = useContext(SettingsOpenerContext);
open?.(`/board/cards/${card.id}`, t('board.card'));
// in the record
const setHeader = useContext(LayerHeaderContext); // null when the record is not in a layer
useEffect(() => {
    setHeader?.({title: card.title, subtitle, actions: <CardMenu />});
    return () => setHeader?.(null);
}, [setHeader, card]);
```

The record owns its scroll in the layer. `LayerCloseContext` closes it (after a delete). A
cold link opens the record over `parent`; a link to another record stays in the layer.

## Startup and sign-in

- `createGlassApp({startup: {useReady, usePending, indicator, onReady, recoveryAction}})`
  gates the splash; `recoveryAction` is a second way out of a slow start, shown after
  `recoveryDelay`. `mount` waits for the start language.
- `providers` wrap the router from outside (data layer, auth). Providers that need the
  router (they navigate or read the location) go in `inRouter`, mounted inside it around
  every route.
- `onError` receives every render error: a route's (the route error page shows it) and the providers' (an error reporter).
- `signedOut` sends a signed-out visitor to `redirect(returnTo)`; the sign-in page is a
  `layout: 'standalone'` route that navigates to `returnTo` with `replace: true`.
- `open` is the handler for modified clicks (the Tauri opener on a desktop shell).

## A page with its own fixed regions

A chat or a board that lays out a fixed composer or columns marks its root with
`data-dg-fixed-content`: the shell then leaves scrolling to the page. A region that owns
a rightward pan (a board at its start) marks itself `data-yields-back-swipe`. These two
attributes are the whole escape hatch; anything more is a question to duckglass.

## Must not

- A second list of sections anywhere (a local nav, a tab strip of sections).
- A hook inside `title`; a fetch inside a `use*` field.
- `lazy`/`loader` on a route; a `useNavigate` in a sheet; a sheet not listed on its route.
- A route guard built from `useVisible`.
- A path-addressed record page where a query-addressed sheet is meant.
