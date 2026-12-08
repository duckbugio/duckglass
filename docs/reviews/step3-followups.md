# Step 3 review (glass-shell): left for step 4, the skill and step 7

Fable review of 8e73539..289bb56 (2026-12-08). The code items are done; what changed is in
ARCHITECTURE.md, "Step 3 review follow-ups". What remains is not code for now.

## Step 4
Done in step 4 (ARCHITECTURE.md, "Step 4 as built"): native paths with dg- ids (tab bar, header group,
filter strip and sheet, context and sheet menus, page sheet with header actions and the unsaved-changes
guard, the settings layer) on iPhone 17; the Duo fold with an open sheet (open, half open, closed); the static
splash; accent selection of tabs and filters in light and dark; the template's `AccentColor`, canvas
`index.html`, window `backgroundColor` and launch screen from one pair. `@tauri-apps/api` stays a peer, pinned to
`~2.12.5` in the workspace.

Still open:
- On a device: `set_tint` reaching pickers, alerts and a window opened after the tint was set (the sheets,
  menus and caret were seen in the accent); the back-swipe underlay and tab takeover between roots were not
  driven; iPad was captured but not driven by taps; macOS content was not captured.
- Port DuckBug's iPad filter rail test (a wide filter group in its own rail beside a search field) once the
  shell tests can emulate iPad detection.

## Skill
- Hook-field rules; title is not a hook; plain route objects (`GlassRouteObject`, no `lazy`/`loader`: `React.lazy`
  in `element`); `defineManifest` and `manifest.route()`.
- Inside a sheet or layer use kit navigation, never react-router `useNavigate`.
- Compact vs wide: wide for content records, compact for forms and short records. A sheet's content scrolls in
  the shell's `ScrollArea` + `PageContent` unless it says `scroll: 'own'`.
- List each sheet on its route (a parent route's `sheets` cover its children).
- Settings next to a page are a route with `layer: 'settings'` opened by `SettingsButton href`.
- `useVisible` is not a route guard. A page with its own fixed regions (chat, board) marks its root
  `data-dg-fixed-content`. A section without a docked search sets `dockSearch: false`.

## Step 7
- SectionDef.path static but DuckBug sections are `/organizations/${orgId}/…` → route pattern + useHref hook.
- Path-addressed detail sheets (`/projects/:id/(log|error)-groups/:id`): owner chose a clean break to query sheets.
- Drawer compose-button slot; contentReady hook + content key (scopeReady, re-key by organisation); signed-out
  `/` landing page; FilterShortcutScopeContext, local-VPN bypass, header subtitle symbol, edgeEpoch (the shell's
  is the history key; DuckBug's project tabs kept one epoch across tab switches).
- A thread layout (the dropped `layout: 'immersive'`): content padding, composer bottom inset, a kit frame.
- `--removed-body-scroll-bar-size` in the kit's `SideMenuLayout.scss` is never set: drop it with the settings
  layout pass.
