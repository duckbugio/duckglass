# Step 3 review (glass-shell): follow-ups

Fable review of 8e73539..289bb56 (2026-12-08). Item 4 (manifest hook field names) went to the glass-ui API pass.

## P0 (before step 4)
1. **Native selection tint lost.** guest-js api.js:908-929 reads `selectedTintToken` and accepts only `#rrggbb`; glass-ui
   tokens are `color-mix()` → `selectedTint` undefined → iOS tab bar system blue, filter rail loses filter tint.
   Resolve the token to sRGB in the SDK (probe element `color: var(token)`, parse computed rgb()/color(srgb …));
   native falls back to NGBrandColor() when absent; guest-js test with a color-mix token. Fix ARCHITECTURE claim.
2. **App tint reaches only set_navigation surfaces.** Sheets, pickers (GlassInputs.m:938), UIMenu checkmarks, caret,
   alerts inherit window tint (system blue). Add `set_tint` setting `window.tintColor` on every window (iOS) with a
   light/dark pair; `setTint` must honour accentDark (createGlassApp.tsx:51); template generates AccentColor asset.
3. **Settings layer traps every navigation.** settingsLayer.tsx:49-56 unconditional options; readSettingsEntry trusts
   history state. Declare layer membership on the route (`glassRoute({layer:'settings'})` or from SectionDef.settings);
   keep the entry only while the target is a layer route, else plain push; re-stamp entries missing state
   (DuckBug app/WorkspaceSettingsRoutes.tsx:71-82); `useSheet.open` must keep location.state (stateWith). Record the
   dropped `replaceOnClose` cold-link layer as deviation or port it.
5. **Routes rendered with useRoutes, not data routes.** lazy/loader/action/errorElement silently break. Export
   `GlassRouteObject`, type `routes` with it, dev-throw on lazy/loader; state in §7.

## P1
6. Sheet content gets no column/inset without its own ScrollArea (DetailSheet.scss:30-34; sheets.tsx:156-158):
   SheetLayer wraps in ScrollArea + PageContent by default, `SheetDef.scroll: 'own'` opt-out.
7. Wide sheet over the sidebar is DuckBug behaviour (accept). Example record → `size: 'compact'`; consider compact as
   default; skill: wide for content records, compact for forms/short records.
8. Scroll ownership decided three ways (MutationObserver AppShell.tsx:29-41; RouteBackUnderlay.tsx:56 root heuristic):
   one CSS rule `.dg-app-shell__content:not(:has(.dg-rail-layout)) { overflow: auto }`, delete the observer and the
   heuristic. Replace product selectors `.org-chat`, `.kanban-page-view`, `.kanban-board-skeleton`,
   `.project-page__container--*` (_shell.scss:1093,1211,1220,1608-1609) with `data-dg-fixed-content`.
9. `layout: 'immersive'` only sets classes: ship shell CSS (content padding-top 0, bottom-inset variable for a composer)
   and a kit frame, or drop it from the public type until step 7.
10. BackChrome lost its destination scope (BackChrome.tsx:18): add `href` to BackUnderlayScreen or use
    `useActiveMobileHeaderLead()?.backHref ?? screen.backHref` for the scope, else native bars flash on pop.
11. `SectionDef.settings` only mounts the sheet, no gear: wire SettingsButton without href to open it, or delete.
    `search: 'header'` vs `'none'` identical: implement or reduce to `dockSearch?: boolean`.
12. Missing `handle.sheets` entry fails silently: dev warning in useSheet; dev assert unique params not in
    SCREEN_QUERY_KEYS; `defineManifest()` typing glassRoute on section ids.
13. Canvas hard-coded lavender (_shell.scss:36-40): derive from `--dg-accent-tone`. Port the unified cold-start
    background (DuckBug Layout.tsx:108-116); template index.html + Tauri backgroundColor use the same values.
14. Extend the example to a typical app: Filters, ActionsMenu, CreateButton, useHeaderTitle, hook badge, signedOut with
    standalone /login, a settings-layer route, sidebarFooter. SettingsPages.tsx:35 repeats the header title.

## P2
15. Port native-surface tests: AppMobileTopBar.native.test.tsx, AppMobileBottomNavigation.test.tsx,
    WorkspaceSidebarGlass.test.tsx, WorkspaceRouteBackUnderlay.test.tsx, WorkspaceMobileHeader.test.tsx,
    WorkspaceMobileNavigation.test.tsx.
16. Section hooks run once per consumer: resolve once in ShellProvider.
17. `useVisible` false does not guard the route: document or redirect.
18. Unprefixed vars: `--mobile-header-min-heigth` (typo), `--header-toolbar-count`, `--header-side-width`,
    `--removed-body-scroll-bar-size`.
19. `handle` only from the deepest route (screen.ts:59-65): merge section/sheets up the match chain.
20. Back pushes the parent (MobileChrome.tsx:44): faithful; note.

## For step 4 / skill / step 7 (not code now)
- Step 4: no native path has run with dg- ids; check tab takeover between roots, back swipe underlay, sheet as UIKit
  page sheet with useSheetHeader actions, Duo fold with an open query sheet. Static splash in index.html (mount waits
  for language). `@tauri-apps/api` hard peer for web-only.
- Skill: hook-field rules; title is not a hook; plain route objects; inside a sheet/layer use kit navigation, never
  react-router useNavigate; compact vs wide; list each sheet on its route; useVisible is not a route guard.
- Step 7: SectionDef.path static but DuckBug sections are `/organizations/${orgId}/…` → route pattern + useHref hook;
  path-addressed detail sheets (`/projects/:id/(log|error)-groups/:id`) — owner chose clean break to query sheets;
  drawer compose-button slot; contentReady hook + content key (scopeReady, re-key by organisation); signed-out `/`
  landing page; FilterShortcutScopeContext, local-VPN bypass, header subtitle symbol, edgeEpoch.
