# DuckBug step 7: what the codemod leaves to hand edits

`apply.mjs` was run on a scratch copy of DuckBug's `frontend/src` (main, 2026-12-08) with the
files that moved to `glass-ui` deleted first, along with their tests. The files that stay are
`DuckIcons`, `timezone`, `DuckLoadingState`, `ObservabilityEmptyState`, `Breadcrumbs`,
`SearchIcon`, `CompactStickerTags`, `agentDefaultAvatar`, `Markdown/articleDestination` and
`Markdown/Markdown.fixtures`. The run changed 1308 files and merged no names.

After the run, every `@/shared/*` import resolves except the ones below. Every
`--dg-*`/`--ui-*` read resolves against `glass-ui/dist/styles.css` and DuckBug's own
declarations, with these exceptions:

- `--dg-space-8` is undefined in DuckBug today (`--db-space-8`).
- The kit and shell set these at runtime: `--dg-native-bottom-inset`, `--dg-visible-height`,
  `--dg-native-tab-*`, `--dg-mobile-dock-tab-pitch` and `--dg-sheet-footer-height`.

Everything that is left is listed here. Counts are uses in the scratch run.

## Imports and names

| What | Where | Edit |
| --- | --- | --- |
| `ThemeProvider` (113 in 32 files, mostly tests) | `app/App.tsx`, test wrappers | delete the wrapper; the theme class is set by `glass-ui/appearance` |
| `Theme` from the root entry | `app/App.tsx` | `import type {Theme} from '@duckbugio/glass-ui/appearance'` |
| appearance effector stores (`$themePreference`, `themePreferenceChanged`, `$lavenderMode`, `lavenderModeChanged`, `$liquidGlass`, `liquidGlassChanged`, `THEMES`; 34 in 9 files) | `app/model/themeModel.ts`, `AccountPage`, `LiquidGlassPreference`, `WorkspaceAppShell` | `/appearance` exports functions, not stores: `getAppearance`/`useAppearance`/`subscribeAppearance`, `setTheme`, `setLiquidGlass`/`useLiquidGlass`. The stored value `'auto'` is now `'system'`, and the keys are `dg.appearance.*`. Lavender mode is DuckBug's own palette, so its store stays in the app. |
| default imports `TableSelection` (10), `Table` (4), `CodeBlock` (4) | tables, `ErrorDetail`, `TracePage`, `JsonToTable` | named imports |
| chrome that `glass-shell` owns: `MobileToolbarProvider`/`Target`, `useActiveMobileHeader*`, `MobileHeaderProviders`, `SideBarToolbarTarget`, `MobileSearchDock*`, `useMobileNativeHeader`, `MobileHeaderTitleAction`, `MobileHeaderPageTitle`, `BackUnderlayScreen`, overlay-stack reads in `useIosBackSwipe`, `useInteractiveMobileBack` (39 + 3) | `widgets/Layout/*`, `ChatBackUnderlay`, `WorkspaceSettingsSheet`, their tests | replaced by the shell manifest in step 7. Until then they import from `@duckbugio/glass-ui/internal`; `useInteractiveMobileBack` lives in `glass-shell`. |
| providers no longer exported (`MobileHeaderTitleProvider`, `MobileHeaderPageTitleProvider`, `HeaderLeadProvider`, `FilterShortcutScopeContext`) | 3 tests, `widgets/Layout/Layout.tsx` | tests render inside `MobileHeaderProviders` (`/internal`); the shortcut scope is the `useSavedShortcuts(scope)` argument |
| kit internals used by product code: `createNativeSearchRevision`, `dismissNativeOutsideOverlays`, `blocksNativeControl`, `HOVER_BOUNDARY_CLOSE_DELAY_MS`, a mock of `useNativeSheetSupport` | `ObservabilityTextInput`, 3 tests | `ObservabilityTextInput` moves to `SearchField` (`/page`); the tests stop reaching into the kit |
| `workspaceProjectObservabilityScope` | `ProjectTabs`, `AppMobileTopBar` | product scope: move the function into DuckBug unchanged, calling `nativeGlassScope` from `/page` |
| `AGENT_DEFAULT_AVATAR` from the `@/shared/ui/Avatar` index | `CallSession`, `useNativeAssistants` | import from `@/shared/ui/Avatar/agentDefaultAvatar` (kept); its test imports `Avatar` from `@duckbugio/glass-ui` |
| relative imports into moved files: `./isTauriShell` (3), `./shouldHandleSpaLinkNavigation` | `shared/lib/useBrowserLink`, `shared/lib/router/spaLinkClickHandler` | `@duckbugio/glass-ui/platform` and `@duckbugio/glass-ui` |
| `./shared/ui/DuckUi/DuckUi.scss` | `main.tsx` | `import '@duckbugio/glass-ui/styles.css'` then `@duckbugio/glass-config/codemods/duckbug-theme.scss` (the original palette and fluid headings) |

## Props and values

| What | Edit |
| --- | --- |
| `native="sfsymbol"` on `Button` (12 in 11 files) | `native` (the symbol comes from `icon`) or `native={icons.x}` |
| `nativeSymbol` on header actions, `ActionsMenu`, `SettingsButton` (8) | drop it; pass `icon` as a glass-icons `GlassIcon` (its `symbol` is used) |
| `symbol:` on menu items | drop it; `icon: icons.x` carries the symbol. A menu array of literals may need a `MenuItem[]` annotation. |
| `filterName` on `FilterSelect` (23 in 10 files) | `icon={icons.x}` |
| `FILTER_ICONS.<product key>` (`triage`, `source`, `severity`, `activity`, `review`, `checks`, `conflicts`, …) | `icons.x` from `@duckbugio/glass-icons`; the kit keeps `status`, `created`, `author`, `people`, `display` |
| `AppIcon` names `branch`, `cube`, `log`, `pulse`, `pull-request` (2) | `<Icon data={icons.x}/>` |
| `Text color="positive"` / `"warning"` (24 in 19 files), `variant="code-1"` (2) | `color="success"`; warning has no text colour (text never takes a fill colour), so use `secondary` or a `StatusDot`; `code-1` becomes a `<code>` in `body-2` |
| `.workspace-filter-bar` wrapper divs around `Filters` (32 in 12 files) | `<Filters facets={…}>`: the kit draws `dg-filter-bar` and derives `activeCount`. `KanbanFilterBar`'s ref becomes the `ref` prop. |
| `FilterShortcutConfig.legacy` | dropped; saved shortcuts are keyed by scope only |
| `workspaceClassName` on `Page`/`RailLayout` (7) | renamed to `mainClassName` by the codemod; check the 7 sites still mean the main column |
| `LazyLottieIcon` poster | set `data-native-icon-poster` on the poster and `--dg-native-icon-poster` on the icon (was `.lazy-lottie-icon__poster`, `--lottie-poster`) |
| `ChatThreadScroll` | add `data-native-clip` to the scroller (was `.org-chat__thread-scroll`) |
| `data-workspace-create` in `_mobileHeader` overrides | `data-create` |
| native glass scopes keyed by `memoryTab`, `server`, `folder`, `document`, `entity` | pass them to `nativeGlassScope(route, [...SCREEN_QUERY_KEYS, ...])` where DuckBug scopes a screen; the shell's own scopes use `tab` and `section` only |
| `PullRequestsPanel` declares `--observability-marker-top/-bottom` for the kit's record table | the kit reads `--dg-record-marker-*` and apps may not declare `--dg-*`: drop the override or ask for a table prop |

## Product rules removed from kit files

The kit dropped these product selectors. Step 7 puts each one back in its feature's SCSS:

- sticker chips
- `issue-group-quick-action`
- knowledge help
- task form fields
- the toolbars of the signals and PR panels
- `dashboard-story`
- `project-coder-setup` (including `globals.scss`'s `:not(.project-coder-setup-modal__root)`)
- `.tabs-neon`
- `.data-loader`
