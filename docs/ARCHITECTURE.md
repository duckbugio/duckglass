# duckglass architecture

Target layout and contracts of the repository: where things go and what they promise.

duckglass is a UI stack for Tauri 2 apps on Apple devices: a native Liquid Glass plugin,
a React kit, an app shell that owns the chrome on every device, and a skill that teaches
a coding agent to build screens from them. A new app installs the packages, declares its
sections and writes pages. It never writes chrome.

The code comes from the DuckBug frontend (`shared/ui`, `widgets/Layout`,
`native-plugins/tauri-plugin-native-glass`). The first release is an **extraction, not a
redesign**: files move, product names are removed, behaviour stays.

## 1. Principles the layout enforces

Only the kit (no local button, sheet, header or colour in an app). Fix the owner
component, not the page. One place per decision: a section is declared once and sidebar,
dock, native tab bar, title, Back target and empty-state icon derive from it. One
component on every device, which owns its native presentation; a page never branches on
the platform or reads a safe area. The shell places chrome; a page only registers it.

## 2. Repository layout

```text
crates/
  tauri-plugin-native-glass/     Rust + ObjC/Swift plugin; also the npm package @duckbugio/glass-native
                                 (plugin guest SDK: api, react adapter, presentations, scroll-edge.scss)
  wry/                           the patched wry (section 9)
  wry-protocol-check/            macOS regression of the wry patch (not published)
packages/
  glass-intl/     @duckbugio/glass-intl     i18n runtime, plurals, dates, numbers, time zones
  glass-icons/    @duckbugio/glass-icons    icon set: SVG data + SF Symbol per icon
  glass-ui/       @duckbugio/glass-ui       React kit: tokens, styles, components, native-glass hooks
  glass-shell/    @duckbugio/glass-shell    app shell, section manifest, react-router integration
  glass-config/   @duckbugio/glass-config   eslint, prettier, stylelint, tsconfig, browserslist, vite preset
templates/
  app/                           starter Tauri app: shell + two sections + settings, runs on every device
    design/                      its duckscreen project config, complete, with the reference captures
  .cargo/config.toml             inside this repository: the template builds against crates/ (not copied)
skills/
  duckglass/                     SKILL.md + references/ (see SKILL-OUTLINE.md)
gallery/                         the component catalogue app (every component, every state); also the QA fixture host
docs/
```

`@duckbugio/glass-native` is published from the crate folder itself: its `package.json`
ships `guest-js/` and `styles/`, and the folder is an npm workspace of the root, so there is
one source and no `packages/glass-native` copy or link. The root `Cargo.toml` is a workspace
of the plugin and the wry check; it patches `wry` to `crates/wry` and its `Cargo.lock` pins the
Tauri version a release supports.

### Dependency direction

```text
glass-config, glass-intl, glass-icons     no dependencies of ours
glass-native                              peer: @tauri-apps/api, react (optional)
glass-ui     -> glass-native, glass-intl, glass-icons      peer: react, react-dom
glass-shell  -> glass-ui                                   peer: react-router >= 7
app          -> glass-shell, glass-ui, glass-intl, glass-icons; dev: glass-config
```

Never upward, never sideways; CI lints the boundaries. `glass-ui` imports no router, no
data library and no state library. Its only third-party runtime dependency is
`@tanstack/react-virtual`; `react-markdown`, `remark-gfm` and `prismjs` are optional
peers of the `/markdown` entry. Removed during extraction: Gravity packages, `effector`,
`@tanstack/react-query`, `lucide-react`, `lottie-web`, `bem-cn-lite`, `react-hotkeys-hook`.

### Install and versioning

- **One version for everything**: crate, npm packages, template and skill share one
  `vX.Y.Z` tag. A mismatch between the JS SDK and the crate is a startup error naming
  both versions. `0.x` minors may break, each with a codemod in `glass-config/codemods/`.
- **npm: the public registry**, published from CI. npm cannot install a sub-folder of a
  git repository, so a git tag is not an install path for six packages.
- **Cargo: git dependency by tag** (crates.io optional later):

  ```toml
  [dependencies]
  tauri-plugin-native-glass = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.46" }
  [patch.crates-io]
  wry = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.46" }
  ```

- Packages ship ESM, `.d.ts` and compiled CSS (Sass sources for the mixins only); the
  consumer needs no build step beyond its own Vite.

## 3. `@duckbugio/glass-ui`: the React kit

One package, entry points by need. A consumer imports from an entry, never from a deep
path.

| Entry | Holds |
| --- | --- |
| `@duckbugio/glass-ui` | primitives, controls, overlays, menus, lists, states |
| `/page` | page frame, toolbar, search, header actions, detail sheet |
| `/filters` | facets, filter strip, filter sheet, shortcuts |
| `/settings` | settings hub, rows, groups, sections |
| `/native` | native-glass hooks, for kit authors and rare app needs |
| `/markdown`, `/media`, `/date-picker` | optional heavy pieces |
| `/styles.css`, `/scss` | compiled styles; Sass mixins (`scrollEdge`, `divider`, `scale`) |
| `/appearance`, `/platform`, `/haptics` | theme and material state; device facts; haptics |

### What moves, by source folder in `shared/ui`

Names stay as they are unless a rename is listed here or in "Public names" below.
DuckBug's `Workspace*` names become short public names; DuckBug follows with the same
import codemod (`glass-config/codemods/names.json` is the single source).

| Group | Moves | Renames |
| --- | --- | --- |
| Primitives and controls | `DuckUi/primitives` (`Box`, `Flex`, `Text`, `Icon`, `Label`, `Link`, `Card`, `Divider`, `Alert`, `Loader`, `Spin`, `Progress`, `Skeleton`, `ThemeProvider`), `DuckUi/controls` and `fields` (`Button`, `IconButton`, `Checkbox`, `Radio*`, `SegmentedRadioGroup`, `Slider`, `Switch`, `SwitchGroup`, `TextInput`, `TextArea`, `Pagination`), `NativeTextInput`, `select*`, `tabs`, `data` (`Tab`, `TabList`, `Stepper`), `Pressable`, `Avatar`, `StatusDot`, `RequiredMark`, `FieldHelp`, `ShortcutHint`, `CopyInput`, `CopyTextButton`, `InputWithClear`, `TextAreaWithClear`, `DebouncedTextInput`, `DiscreteSlider`, `RangeSlider`, `DurationSlider`, `OutlineGlowField`, `CompactTags`, `Breadcrumbs`, `DragHandleIcon` | folder `DuckUi` → `core`; `AppUi/ActionIsland` → `core`; `AppUi/Button`, `NativeButton`, `Icon` are deleted (aliases) |
| Overlays and sheets | `DuckUi/overlays`, `dialogParts`, `dialogForm`, `overlaySurface`, `popup`, `menu`, `DropdownMenu`, `toaster`, all `overlay*`/`useDialogSheet`/`useDrawerPresence`/`sheet*` internals, `WorkspaceDetailLayer`, `SheetSection` (`SheetFact`, `SheetData`, `SheetTabs`, `.sheet-group`, `.sheet-records`), `SheetFooter`, `ConfirmDeleteModal`, `AppUi/ConfirmDialog`, `AppUi/DialogPrompt`, `FloatingTooltip`, `MediaViewer`, `NativePresentation`, `nativePresentationRegions` | `AppConfirmDialog` → `ConfirmDialog`; `AppDialogPrompt` → `DialogPrompt` |
| Lists and rows | `Table` (`Table`, `WorkspaceRecordList`, `TableSelection`, skeleton), `DuckUi/TableBody`, `useTableSelection`, `WorkspaceList`, `ItemCard` (`ItemCardTwoRows`, `MetaRow`, `EnabledIndicator`, skeleton), `RowActionsMenu`, `InfiniteListFooter`, `PullToRefresh`, `PaginationWithControls`, `StatusCards`, `SideMenuButton`, `WorkspaceChoiceItem`, `useListboxKeyboard` | `ObservabilityTable.scss` → `RecordTable.scss`; `ObservabilityTableSkeleton` → `RecordTableSkeleton` |
| Filters | `WorkspaceFilters`, `WorkspaceFilterMenu`, `WorkspaceFilterOptionRow`, `FilterFacets` (`FilterFacetMenus`, `FilterFacetFields`, `filterIcons`), `FilterSheet` (`FilterPopover`, `FilterOptionsSkeleton`), `FilterShortcuts`, `CompactFiltersHeader`, `FilterParticipantOption` | `FilterParticipantOption` → `FilterPersonOption`; date range from `ObservabilityDateRange` → `FilterDateRange` |
| Forms and settings | `SettingsMobileHub` (`SettingsMobileHubGroup`, `Row`), `SettingsNav`, `SettingsSection`, `SettingsSideStackLayout`, `SideMenuLayout`, `SectionHeader`, `PageContainer`, `DuckDatePicker` | `SettingsMobileHub*` → `SettingsGroup`, `SettingsRow`; `DuckDatePicker` → `DatePicker` |
| States | `EmptyState`, `FeatureState`, `DataFetchError`, `ErrorBoundary`, `RouteErrorPage`, `AppStartupBoundary` | none |
| Page frame and toolbar | `WorkspaceFrame` (`WorkspacePage`, `WorkspaceToolbar`, `WorkspaceContent`, `WorkspaceScrollArea`, `WorkspaceSplitPane`, `WorkspaceRightRailLayout`), `WorkspaceRightIsland`, `WorkspaceResizeHandle`, `WorkspacePageHeader`, `WorkspaceSearch`, `WorkspaceCreateButton`, `WorkspaceActionsMenu`, `WorkspaceSettingsButton`, `WorkspaceHeaderActionGroup`, `WorkspaceHelp`, `MobileHeaderActionButton`, `MobileBackUnderlay`, `MacWindowTitlebar`, `WorkspaceNativeGlassScope` | none |
| Native-glass hooks | `useNativeGlassSurface`, `useNativeGlassControl`, `useNativeGlassActive`, `useNativeGlassId`, `useNativeGlassNavigate`, `useNativeTabBarLayout`, `useNativePickerSource`, `NativeGlassNavigation`, `NativeGlassAction`, `NativeGlassScrollContent`, `NativePickerSource`, `nativePickerModel`, `nativeSemanticSurface`, `native*Artwork`, `nativeTooltipTitle`, `restoreControlFocus` | exported from `/native` only |

Optional entries: `Markdown` + `CodeBlock` → `/markdown`; `MediaViewer` → `/media`.

### What stays in DuckBug

`Observability*`, `Heatmap*`, `Kanban*`, `PromptBuilder`, `AssistantWorking`,
`DuckLoadingState`, `StickerChip`, `VoiceBubbles`, `BrandMark`, `LegalLinks`,
`RequestDetails`, `JsonToTable`, `TaskFormFields`, `GroupActivityCounter`,
`HeldKeyState`, `planCardStyles`, `AvatarEditor`, `SetupStepBlockHeader`,
`AdminSection*`, `LazyLottieIcon`, `WorkspaceSidebarLottieIcon`, `WorkspacePreviewScene`,
`icons/CookieIcon`, the pull-to-refresh mascot (the kit's indicator is a neutral
spinner: the app sets its own once through `PullRefreshIndicatorContext`, a list overrides it
with `indicator`), `OrganizationProjectFilter` and every entitlement or
organization concept. They import the kit like any feature.

### Internal dependencies that move with the kit

| DuckBug source | Goes to | Note |
| --- | --- | --- |
| `shared/lib/layout/*` (header action, lead, title, slot and toolbar contexts, `useMobileViewport`, `useTabletLayout`, breakpoints, `appLayoutMediaContext`) | `glass-ui/src/layout` | public hooks: `useHeaderAction`, `useHeaderTitle`, `HeaderToolbarAction`, `useLayoutMedia`, `useTabletLayout`. `Mobile` is dropped from the public names; `useMobileHeaderAction` → `useHeaderAction`, `MobileToolbarAction` → `HeaderToolbarAction` |
| `shared/lib/dom/guards`, `reducedMotion`, `tooltipDelay`, `clipboard`, `motion/surfaceMotion`, `motion/useSheetMotion` | `glass-ui/src/lib` | `guards` is public (`isElement`, `isHTMLTag`, `isSvg`) |
| `shared/lib/react/` hooks the kit uses (`useMediaQuery`, `useScrollEdges`, `useScrollReveal`, `useHoverDisclosure`, `useDebouncedValue`, `useNativeGlassSupport`, `useNativeSheetSupport`, `useLiquidGlassMaterial`, `useKeepScreenAwake`) | `glass-ui/src/lib` | |
| `shared/lib/react/useIosBackSwipe`, `useInteractiveMobileBack`, `shared/lib/routing/coveredLocation`, `mobileBackRoute`, `shared/lib/router/*` (`useSpaLinkProps`, `spaLinkClickHandler`, `searchParamsHref`) | `glass-shell` | router-bound; see section 7 |
| `shared/lib/isTauriShell`, `shared/platform/*` | `glass-ui/platform` | `detectPlatform`, `isTauriShell`, `dynamicType`, `sideBar`, `macWindowAppearance` |
| `shared/model/appearanceModel`, `themeModel` | `glass-ui/appearance` | rewritten on `useSyncExternalStore`, no effector. State: `theme` (`light`/`dark`/`system`), `liquidGlass`. DuckBug's lavender mode stays in DuckBug as a theme class |
| `shared/haptics` | `glass-ui/haptics` | `@tauri-apps/plugin-haptics` is an optional peer; no-op without it |
| `shared/i18n/i18n.ts`, `countText`, `language*` | `glass-intl` | section 5 |
| `shared/lib/format/*`, `timezone.ts` | `glass-intl/date`, `/number` | section 5 |
| `styles/_scale`, `_divider`, `_scrollEdge`, `_glassMaterial`, `_actionMaterial`, `_workspaceLayer`, `_sheet-footer`, `_settings-*`, `text`, kit part of `globals.scss` and `variables.scss` | `glass-ui/src/styles` | fonts and product palettes stay in the app |
| `shared/assets` | nothing | product art; the kit ships no raster asset |
| `@tanstack/react-query` uses inside `shared/ui` | removed | components take plain props (`loading`, `error`, `onRetry`, `hasMore`, `onLoadMore`); the app adapts its data library |

Kit strings (Close, Back, Cancel, Clear, Search, "Nothing found", retry, pagination)
live in `glass-ui/src/locales/{en,ru,de,es,fr,pt}.ts` under the `glass.` key prefix and
are registered by the kit itself.

### Public names (owner decision 2026-12-08: short names)

| DuckBug | duckglass | | DuckBug | duckglass |
| --- | --- | --- | --- | --- |
| `WorkspacePage` | `Page` | | `WorkspaceDetailLayer` | `DetailSheet` |
| `WorkspaceToolbar` | `Toolbar` | | `WorkspaceList` | `List` |
| `WorkspaceContent` | `PageContent` | | `WorkspaceRecordList` | `RecordList` |
| `WorkspaceScrollArea` | `ScrollArea` | | `WorkspaceChoiceItem` | `ChoiceItem` |
| `WorkspaceSplitPane` | `SplitPane` | | `WorkspaceFilters` | `Filters` |
| `WorkspaceRightRailLayout` | `RailLayout` | | `WorkspaceFilterMenu` | `FilterMenu` |
| `WorkspaceRightIsland` | `SideIsland` | | `WorkspaceFilterOptionRow` | `FilterOptionRow` |
| `WorkspaceResizeHandle` | `ResizeHandle` | | `WorkspaceHeaderActionGroup` | `HeaderActionGroup` |
| `WorkspacePageHeader` | `PageHeader` | | `MobileHeaderActionButton` | `HeaderActionButton` |
| `WorkspaceSearch` | `SearchField` | | `WorkspaceNativeGlassScope` | `NativeGlassScope` |
| `WorkspaceCreateButton` | `CreateButton` | | `MobileBackUnderlay` | `BackUnderlay` (shell-internal) |
| `WorkspaceActionsMenu` | `ActionsMenu` | | `MacWindowTitlebar` | `WindowTitlebar` (shell-internal) |
| `WorkspaceSettingsButton` | `SettingsButton` | | `WorkspaceHelp` | `HelpButton` |

CSS classes `.workspace-*` become `.dg-*` with the short name (`.dg-page`, `.dg-toolbar`,
`.dg-detail-sheet`). Elsewhere in this document the old names describe the source.

### Step 2 as built (2026-12-08)

Where the kit differs from the plan above:

- **Build.** Vite library mode builds `src/entries/*.ts` into one bundle per entry and one
  `dist/styles.css`; `tsc -p tsconfig.build.json` writes declarations; the TypeScript base is
  `glass-config/tsconfig/kit.json`. `glass-intl` is a peer. `/scss` is
  `src/styles/_mixins.scss` (`scroll-edge-*`, `divider-*`, `scale-*`).
- **App-supplied pieces are contexts or slots, never imports:** `NavigationProvider` /
  `createNavigation`, `LayoutMediaProvider`, `FilterShortcutStoreContext` (a
  `UseSavedShortcuts` hook instead of react-query), `SettingsLayerContext` /
  `SettingsOpenerContext`, `HeaderTitleContext` / `SheetTitleContext`,
  `MarkdownLinkResolverContext`, `AvatarImageProvider`, `PullRefreshIndicatorContext`; slots `TableSelection empty`,
  `AppStartupBoundary pending|indicator|recoveryAction`, `RouteErrorPage error`,
  `ErrorBoundary onError`, `BackUnderlay onEnter`, `PullToRefresh indicator`;
  `useRailWidth(storageKey)`.
- **Product selectors became data attributes** the app sets: `[data-filter-sheet-option]`,
  `[data-filter-sheet-options]`, `[data-settings-form]`, `[data-page-viewport]`,
  `[data-page-own-chrome]`, `[data-own-title-bar]`. Product rules that styled DuckBug
  features from kit files (task form pickers, sticker chips, issue quick actions, roadmap
  paging, project menu width, knowledge help, signals and pull-request toolbars, kanban and
  chat selectors) stay in DuckBug.
- **Strings.** Kit keys are product-neutral (`search.placeholder`, `filters.title`,
  `filters.reset`, `layout.resizeSidebar`, `help.action`, `common.actions`, `list.loadMore`);
  92 keys in six languages. `CopyInput` takes `copyLabel`.
- **Names and classes.** Besides the table above: `WorkspaceRecord` → `RecordItem`,
  `WorkspaceFilterOption` → `FilterOption`, `WorkspaceFilterControls` → `FilterControls`,
  `FilterParticipantMetadata` → `FilterPersonMetadata`, `WorkspaceDetailSize` →
  `DetailSheetSize`, `WORKSPACE_RIGHT_RAIL_WIDTH_*` → `RAIL_WIDTH_*`,
  `useMobileHeaderPageTitle` → `useHeaderTitle`; `.workspace-right-rail-layout__workspace`
  → `.dg-rail-layout__main`; `observability-select` → `dg-filter-select`,
  `observability-period` → `dg-date-range`, `settings-mobile-hub-row` → `dg-settings-row`,
  `settings-nav-group` → `dg-settings-nav-group`, `line2..4` → `dg-line-clamp-N`. The kit's
  own `--ui-*` family is `--dg-ui-*`; `--workspace-surface-solid` is `--dg-surface-solid`
  (kept apart from `--dg-surface`). All of it is in `codemods/tokens.json` and
  `names.json`, applied by `codemods/apply.mjs` (bin `glass-codemod`).
- **Exports.** `Table` from `RecordTable` is `CardTable`; `TableSelection` and `CardTable`
  are named exports (DuckBug's default imports of them need a manual edit);
  `TableSelection variant` is `'records'`. `WorkspaceList` is styles only
  (`src/styles/list`), so there is no `List` component; `WorkspacePageHeader` is `BackLink`.
  `DurationSlider` is the stylesheet of `DiscreteSlider`.
- **Moves.** `FilterSelect` (the select-backed filter) moved with filters; `EmptyState`
  moved with lists, because `TableSelection` draws it; `Breadcrumbs` did not move (no kit
  consumer). Native files the page frame needs went in with the page frame. `/markdown`
  imports Prism's theme and line-number CSS from the `prismjs` peer (not in `styles.css`).
- **Defaults.** `--dg-accent` defaults to `#2f6fed`. Startup and pull-to-refresh use a
  neutral spinner; no Lottie, no `bem-cn-lite`, no effector.
- **Guards** (`glass-ui/test/imports.test.ts`): no router, react-query, effector, lottie,
  bem, axios or zod import in `src` or the manifest; a folder that shares a name with a
  bundle (`page`, `media`, `appearance`, ...) is imported by its `index`, or apps with
  `allowJs` resolve the declaration to the JS bundle; stylesheets are imported by
  components, because the library build drops re-export-only modules with their CSS.
- **Gallery.** `gallery/` (workspace `@duckbugio/glass-gallery`, port 5180,
  `.claude/launch.json`) renders the built kit with theme, Liquid Glass and language
  switches; `?theme=light|dark` pins the theme. Checked at 1280 and 390 in both themes with
  a clean console.

### Step 2 review follow-ups (2026-12-08)

Changes after the review of step 2, and the deviations it asked to record:

- **Icon contract.** An icon prop takes an `IconSource`: a glass-icons `GlassIcon` or a
  component. `iconComponent(icon)` keeps the `GlassIcon` on the component (`glassIcon`), so
  `iconSymbol(source, fallback)` finds the SF Symbol from either form. The app never types a
  symbol name. The affected props:
  - `Button native` is `true` (the symbol of `icon`) or a `GlassIcon`.
  - The symbols of header actions, `ActionsMenu`, `SettingsButton`, `FilterSelect`/`FilterMenu`
    and `DropdownMenu` items come from their `icon`.
  - `nativeSymbol`, `MenuItem.symbol` and `filterName` are gone.

  This also fixes the ported bug where `HeaderActionButton` always drew `plus`. A component
  icon with no symbol still falls back to `plus`.
- **Entries.** `@duckbugio/glass-ui/internal` holds the `Mobile*` contexts, providers, toolbar
  targets, `BackUnderlay`, `WindowTitlebar` and the overlay-stack and surface-motion
  primitives. Only `glass-shell` imports it, with one exception: an app's own native search
  control (DuckBug's observability filter) takes `createNativeSearchRevision` and
  `dismissNativeOutsideOverlays` from it.

  `/page` exports the public names: `HeaderAction`, `useHeaderAction`, `HeaderLead`,
  `useHeaderLead`, `useHeaderSlot`, `HeaderToolbarAction`, `ToolbarScopeContext`,
  `useToolbarScope`, `useSideBarToolbarTarget`, and also `HeaderTitleContext` and
  `SheetTitleContext` beside `useHeaderTitle`.
- **Surface.**
  - The no-op `ThemeProvider` and the root `Theme` type are gone (`Theme` is in
    `/appearance`).
  - `Text variant`/`color` and `MenuItem.theme` are unions (`TextVariant`, `TextColor`,
    `MenuItemTheme`).
  - Prop types are exported for `Page`, `Toolbar`, `ScrollArea`, `PageContent`,
    `SearchField`, `Filters`, `DetailSheet`, `CreateButton`, `ActionsMenu`,
    `SettingsButton`, `SettingsRow` and `SettingsGroup`.
  - `Page`/`RailLayout` `workspaceClassName` is `mainClassName`.
  - `FilterShortcutConfig.legacy` is dropped.
  - `FILTER_ICONS` keeps `status`, `created`, `author`, `people` and `display`, and
    `AppIcon` lost `branch`, `cube`, `log`, `pulse` and `pull-request`; both were product
    keys.
- **Filters.** `Filters` draws the `dg-filter-bar` wrapper, takes `facets` (rendered as
  facet menus) and derives `activeCount` from them; children still go after the facets.
- **Only `dg-` names.**
  - `glass-ui/test/names.test.ts` fails on any class, custom property, keyframes name or
    selector string in kit SCSS/TS that is not `dg-`. The allowlist is
    `prevent_autofill` (browser autofill) and `--removed-body-scroll-bar-size`
    (react-remove-scroll).
  - The leftovers were renamed: `db-*`/`workspace-*` keyframes, `--dg-purple-strong` →
    `--dg-accent-strong`, `--dg-shell-workspace-top-gap` → `--dg-shell-page-top-gap`, and
    the unprefixed `--page-container-*`, `--settings-*`, `--status-cards-fade-*` and the
    others to `--dg-*`.
  - Product hooks are now attributes: `[data-native-clip]` replaces
    `.org-chat__thread-scroll`, `[data-native-icon-poster]` with `--dg-native-icon-poster`
    replaces the Lottie poster class, and `data-create` replaces `data-workspace-create`.
  - The codemod table has every rename.
- **Recorded deviations.**
  - `.dg-text--header-1/-2` are 24px, then 32px from 960px. DuckBug's fluid
    `clamp(24px, 3vw, 36px)` and the header-2/dialog/route-error sizes return through the
    DuckBug theme sheet (section 6).
  - Hover styles sit under `@media (hover: hover)`. An iPad whose primary pointer is touch
    gets no hover highlight even with a trackpad attached. This matches iPadOS apps and
    was not checked on a device.
  - `SectionHeader` drops a heading equal to `HeaderTitleContext`/`SheetTitleContext` on
    every layout, not only on a phone.
  - `Avatar src` wins over the stored picture of `entityId` (DuckBug preferred the stored
    one).
  - `TableSelection` again defaults the empty description to a hint to change the filters
    (`list.emptyHint`).
  - Native glass scopes are `dg:N:` and the shell's shared root scope is `dg:root:`. They
    were `workspace:N:` and `workspace:root:`. The default selection keys are `tab` and
    `section`. DuckBug's `memoryTab` and detail keys (`server`, `folder`, `document`,
    `entity`) are product keys: `nativeGlassScope(route, keys)` takes them. In step 7 the
    shell's own scope calls still use the defaults.
  - Appearance storage keys are `dg.appearance.*` (no migration).
  - The zod `FilterShortcutSchema` is gone (the app's store validates). The shortcut scope
    is the screen alone; DuckBug's also included the user and organisation, so an app
    that wants per-user shortcuts keys its `UseSavedShortcuts` store by user.
  - `@tauri-apps/api` is a hard peer even for web-only use (`/platform` imports it).
    Step 4 decides whether it becomes optional.
- **Left for step 7.** The product rules dropped from kit files and the hand edits of the
  codemod are in `glass-config/codemods/MANUAL-EDITS.md`. The last product selectors in
  `glass-shell`'s `_shell.scss` went in the step 3 review follow-ups (`data-dg-fixed-content`).

## 4. `@duckbugio/glass-shell`: the app shell

The piece the first consumer lacked. It is `widgets/Layout` with every product concept
replaced by a manifest. It owns, on every device:

| Device | The shell draws |
| --- | --- |
| macOS | one window titlebar drag region, resizable sidebar with groups and badges, account slot, native glass toolbar controls |
| iPhone | native navigation bar (lead, centred title, trailing actions), system tab bar of the active group, docked search, interactive Back swipe with the real previous screen underneath, the menu drawer, keyboard and safe areas |
| iPad | sidebar at regular width, native filter rail, page sheets at form width; compact width falls back to the phone layout |
| iPhone Duo | closed: phone. Open: sidebar, toolbar actions as an icon column in the side bar, sheets clear the side status bar. Fold and unfold keep route, scroll and open sheet |
| Web | the same composition in HTML: sidebar; under 768 px header, drawer and dock |

It also owns the route content host, loading fallback and error page, the covered
location under a sheet, scroll-to-top taps, scroll restore, background inertness of the
overlay stack, and the document and window title.

### Entry

```tsx
createGlassApp({
    manifest,              // sections and navigation, below
    routes,                // react-router route objects, with glassRoute() handles
    theme: {accent: '#2f6fed'},
    intl: {languages: ['en', 'ru'], load: (lang) => import(`./locales/${lang}.ts`)},
    providers: ({children}) => <QueryProvider>{children}</QueryProvider>,   // app data layer
}).mount('#root');
```

`createGlassApp` builds the router, the providers (theme, intl, toaster, overlay stack,
header and toolbar contexts, native-glass scope) and the startup boundary. An app has no
`Layout` of its own.

### Manifest

```ts
type GlassManifest = {
    app: {name: string; mark?: ReactNode};   // sidebar header, window title
    groups: NavGroup[];                      // order = sidebar order; one group = one dock on a phone
    dock?: SectionId[];                      // the same phone tabs on every screen, then "More" (a page, `/more`)
    sections: SectionDef[];
    home: SectionId;                         // section id opened at '/'
    account?: AccountSlot;                   // avatar entry closing the first group
    signedOut?: {useSignedOut: () => boolean; redirect: (returnTo: string) => string};
    sidebarFooter?: ComponentType<{collapsed: boolean}>;   // rare desktop extras
};
type NavGroup = {id: string; title?: () => string};  // title: heads the group in the phone's menu
type SectionDef = {
    id: string;
    group: string;
    title: () => string;                 // called at render, so the language can change
    path: string;                        // root route of the section, a real href
    icon: GlassIcon;                     // SVG + SF Symbol: one artwork on every surface
    iconAnimation?: IconAnimation;       // optional selection motion, web and native tab
    match?: (location: Location) => boolean;   // default: pathname starts with path
    useBadge?: () => number | undefined; // hook; shown in sidebar, drawer, dock, native tab
    useVisible?: () => boolean;          // hook; hides the entry, does not guard the route
    dockSearch?: boolean;                // false: no search circle beside the dock; default true
};
type AccountSlot = {
    title: () => string;                 // label ("Account"): screen title and dock label, not a hook
    useAvatar: () => {src?: string; name: string};   // hook; the name heads the sidebar card
    path: string;                        // the account's settings hub
    useMenu?: () => MenuItem[];          // hook; desktop sidebar popup
    workspace?: {title: () => string; usePerson: () => {src?: string; name: string}};  // phone menu: workspace and person apart
};
```

`defineManifest({...})` returns the manifest with `route(handle)`, a `glassRoute` typed on
its section ids, so a misspelt section or `home` fails to compile; in development it also
throws on a duplicate section id or an undeclared group.

Derived from this list and written nowhere else: sidebar, drawer, dock groups and order,
native tab artwork, active highlight, the `EmptyState` section icon, the root title, and
"root shows Menu, child shows Back". A dock with one item is not rendered.

### Routes

Routes are plain react-router objects typed `GlassRouteObject` (path, index, element or
Component, handle, children). The shell renders them with `useRoutes`, so data-router
fields (`lazy`, `loader`, `action`, `errorElement`, `ErrorBoundary`, `shouldRevalidate`,
`HydrateFallback`) would be ignored; `createGlassRoutes` throws on them instead. Code
splitting is `React.lazy` in `element`; data loading is the app's data layer. The shell
reads one handle:

```ts
glassRoute({
    section: 'invoices',                 // the manifest section this route belongs to
    title?: (match) => string,           // default: the section title
    parent?: (match) => string,          // nested route: where Back and the edge swipe go
    layout?: 'shell' | 'standalone',     // 'standalone': no chrome (sign-in)
    layer?: 'settings',                  // opened from a page: a compact layer over it
    sheets?: SheetDef[],                 // sheets this route accepts
})
```

`section`, `layout` and `layer` are inherited from the nearest ancestor route that sets
them and `sheets` add up along the match, so a parent route can carry them for its
children. A route without `parent` is a root: Menu, no Back. With it: Back, and the swipe
reveals that parent rendered underneath. No other file knows about Back.

### Sheets

A record opens in a sheet over its list, **addressed by a query parameter**, so the page
beneath keeps its header, Menu and scroll:

```ts
export const invoiceSheet = defineSheet({
    param: 'invoice',                    // /invoices?invoice=42
    size: 'wide',                        // 'wide' content sheet | 'compact' form or settings sheet
    scroll?: 'shell',                    // default: wrapped in ScrollArea + PageContent | 'own'
    load: () => import('./InvoiceSheet'),   // default export: (props: {id: string; close(): void}) => JSX
});
const sheet = useSheet(invoiceSheet);
<Pressable {...sheet.link(invoice.id)} />   // real href + SPA click
```

The shell mounts it in `WorkspaceDetailLayer` (UIKit page sheet on iOS and iPadOS,
bottom layer on desktop, bottom sheet on phone web), stacks nested sheets and restores
focus. Short forms and confirmations are `Dialog` / `ConfirmDialog` opened by state.

### What a page registers

Chrome is registered from inside the page with kit components; the shell places it.

A page is `WorkspacePage` → `WorkspaceToolbar` (holding `WorkspaceFilters`,
`WorkspaceSearch`, `WorkspaceActionsMenu`, `WorkspaceCreateButton`) → `WorkspaceContent`
→ `WorkspaceScrollArea`. Declared once, placed per device:

| Declared once | Desktop and macOS | iPhone | iPad regular | iPhone Duo open |
| --- | --- | --- | --- | --- |
| `WorkspaceFilters` (facets defined once: id, label, icon, options, kind) | leading strip, anchored menus, measured overflow | native pill strip; every filter opens `FilterSheet` | one native rail | as iPad |
| `WorkspaceSearch` | trailing field | circle beside the tab bar, opens over the keyboard | trailing | trailing |
| `WorkspaceActionsMenu`, `WorkspaceSettingsButton`, `WorkspaceHelp` | trailing group | header trailing icons, native menus | trailing | icon column in the side bar |
| `WorkspaceCreateButton` | last, with label | header, icon-only `+` | last | side bar |
| `useHeaderTitle(title, subtitle?)` | page heading | centred bar title | heading | heading |
| `useHeaderAction(action)` (sheet or page) | header control | native bar button | same | same |

Facet, menu item and header action shapes are the kit's existing ones (`FilterFacet`,
`MenuItem {id, text, iconStart, action, disabled, description, theme}`,
`HeaderAction {label, icon, onClick, disabled, menuItems}`). The native symbol is read
from the `GlassIcon`; an app never types an SF Symbol name.

### App supplies / shell owns

| The app supplies | The shell owns |
| --- | --- |
| manifest, routes, sheets, locale files, accent colour | every pixel of chrome and its native presentation |
| page content inside `WorkspacePage` | safe areas, keyboard, dock clearance, side-bar insets, scroll-edge fades |
| data layer and auth (`providers`, `signedOut`) | Back, edge swipe, drawer reveal, tab re-tap, scroll restore |
| entity rows, item builders, facets | where filters, search and actions stand per device |

An app must not contain: `position: fixed`, `env(safe-area-inset-*)`, `100vw`/`100dvh`
arithmetic, a header or tab bar element, a platform check, a `popstate` or touch handler
for navigation. `glass-config`'s lint rules fail on each of these outside the kit.

### Step 3 as built (2026-12-08)

Where the shell differs from the plan above:

- **Package.** `@duckbugio/glass-shell` depends on `glass-ui`, `glass-native` and
  `glass-icons`; `glass-intl`, `react-router` 7, React 19 and `@tauri-apps/api` are peers.
  Vite builds `dist/index.js` and `dist/styles.css` (the app imports
  `@duckbugio/glass-shell/styles.css` beside the kit's); its SCSS reads the kit's partials
  from `glass-ui/src/styles` at build time. Root `workspaces` are listed in build order
  (the shell after the kit). Lint uses the new `shell` preset of `glass-config`: `kit`
  without the router ban (the root `eslint.config.js` applies its import rule to
  `packages/glass-shell`).
- **API.** `createGlassApp({manifest, routes, theme, intl, providers, startup, open,
  basename})` returns `{router, mount(target = '#root'): Promise<void>}`; `mount` waits for
  the start language. `startup` gates the splash with `useReady`/`usePending` hooks, an
  `indicator` and `onReady`. `open` is the handler for modified clicks (the Tauri opener in a
  desktop shell; the kit's `window.open` by default, so the shell needs no opener plugin).
  `createGlassRoutes(config)` is the route table it builds (one pathless root route whose
  element is the shell, with an index child so `/` opens the home section). Exports:
  `glassRoute`, `defineSheet`, `useSheet`, `useSheetHeader`, `useSpaLinkProps`,
  `buildSearchParamsHref`, `useSearchParamsHref`, `useManifest`, `useScreen`, `ACCOUNT_ID`,
  `applyAccent` and the types.
- **Additions to the contract.** `AccountSlot.useSubtitle` (the identity's second line);
  `SignedOut.usePending` (a hook: while truthy the shell keeps the URL and shows the loading
  fallback, or the node it returns, such as a retry screen; this is DuckBug's session
  restore); `GlassRouteHandle.section` is optional (a standalone route needs none) and an
  account route names `section: ACCOUNT_ID` or lives under `account.path`; `SheetDef.title`
  and `useSheetHeader({title, subtitle, actions})` name a sheet from inside it. Every
  manifest field that is called as a hook is named `use*` (`useBadge`, `useVisible`,
  `useSignedOut`, `usePending`, `useAvatar`, `useSubtitle`, `useMenu`, `startup.useReady`,
  `startup.usePending`), so `rules-of-hooks` checks both the shell and an app's inline
  arrows. Plain functions keep plain names: `title`, `redirect`, `match`.
  `AccountSlot.title` is the static label of the account screen and dock item; the sidebar
  card shows `useAvatar().name`. `examples/billing` drives the Invoices badge from a store
  through `useSyncExternalStore`, and a test pays an invoice and watches the badge drop.
- **Behaviour.** Content scroll: the content area scrolls unless the page renders a
  `Page`/`RailLayout` frame (`.dg-rail-layout`), which scrolls itself (DuckBug kept a path
  list). A settings layer is DuckBug's `WorkspaceSettingsRoutes`: `SettingsOpenerContext`
  pushes the settings route with `{glassSettings: {background, label}}` in history state;
  the page renders at `background`, the route renders in a compact `DetailSheet`; inside the
  layer a nested `NavigationProvider` (and the shell's links) navigate with `replace: true`
  and the layer's entry, so one Back leaves the settings. Sheets mark entries they push
  (`glassSheet`): close goes back when the sheet was opened in place and replaces a cold
  deep link. `layout: 'immersive'` sets `dg-mobile-shell_chat dg-mobile-shell_immersive`
  (DuckBug's `_chat-thread`) and keeps phone scroll bars; other screens get
  `dg-mobile-scrollbar-hidden`. The kanban back-swipe exception is the
  `[data-yields-back-swipe]` attribute.
- **Dropped product pieces** (they become `sidebarFooter`, `account.useMenu` or
  `iconAnimation` in DuckBug): organisation switcher and list, Do Not Disturb, keep-awake,
  Lottie scenes, layout debug, lavender atmosphere, the project tab chrome scope and the
  header subtitle SF Symbol mapping. `react-hotkeys-hook` is replaced by a plain `Cmd/Ctrl+B`
  listener. Storage keys are `dg.shell.sidebarCollapsed` and `dg.shell.sidebarWidth` (no
  migration). The unified cold-start background class is not ported: the shell paints its
  own canvas.
- **Classes.** `workspace-app-shell*` → `dg-app-shell*`, `workspace-shell-*` →
  `dg-shell-*`, `app-mobile-*`/`workspace-mobile-*` → `dg-mobile-*`,
  `app-bottom-navigation` → `dg-bottom-navigation`, `profile-menu-card` →
  `dg-shell-account-card`, brand mark → `dg-shell-brand-mark`, route loading →
  `dg-route-loading`. The shell sets `--dg-mobile-header-inset`, `--dg-mobile-dock-inset`,
  `--dg-shell-sidebar-width` and the `--dg-native-*` insets the kit reads.
- **Boot.** `createGlassApp` sets `--dg-accent`/`--dg-accent-dark` on `<html>` and passes
  the accent to `glass-native`'s new `setTint` (below); installs
  `installAppleNativeShellBehavior`, `installMacTitlebarBehavior` and
  `installGlobalHapticsListener` once; configures `glass-intl` and picks the browser's
  language; renders `ThemeSync` (`applyTheme` + `syncMacWindowAppearance`),
  `ToasterProvider`/`ToasterComponent`, `ErrorBoundary` and the app's providers around the
  router. The root route renders `RouteErrorPage` on errors. Inside: `ShellProvider`,
  router-backed `NavigationProvider`, `BackRouteContext`, `NativeGlassScope` (shared chrome
  scope on roots), `AppStartupBoundary`, `LayoutMediaProvider`, `EmptyStateIconContext`
  (section icon), `MobileHeaderProviders`, `HeaderTitleContext` (phone only),
  `BackUnderlayChromeContext` (phone only), `SettingsOpenerContext` and the sheet host.
- **Additive glass-ui changes.** `installAppleNativeShellBehavior` in `/platform` (from
  DuckBug, with its test); `NavigateOptions.state`; `Toolbar` and the toolbar scope use
  `getCompactMediaQuery()` instead of a literal 768px; new exports: `TOOLTIP_OPEN_DELAY`,
  `spaLinkClickHandler`, `useHoverDisclosure`, `useHoverBoundaryClose`,
  `useLiquidGlassMaterial`, `useNativeGlassSupport`, `isOverlayTriggerBlocked`,
  `defaultToaster`, `PrepareDropdownMenuGesture`, `MenuItem` (the `DropdownMenu` item type),
  `FilterOptionSeparator`, `useRowLongPress`, `getInitials`, `getAvatarStyleByInitials`,
  `EmptyStateIconContext`, `useMobileNativeHeader`, `useSideBarToolbarTarget`, and in
  `/native` the overlay-stack and surface-motion primitives the shell's drawer and Back
  swipe use; ported `useScrollEdges` (with its test), `useScrollReveal` (with a test) and
  `useKeepScreenAwake(active, {nativeCommand})` (the Tauri command is the app's, no longer
  DuckBug's `call_keep_awake`).
- **glass-native.** `setTint(hex)` stores the app accent; every navigation carries it as
  `tint` (validated `<= 0xffffff` in Rust) and native paints prominent buttons and counters
  with it, falling back to the old purple only without a tint. (As built, the tab selection
  did not follow it: `selectedTintToken` accepted only `#rrggbb` while the kit's tokens are
  `color-mix()`, so tabs fell to system blue. Fixed in the review follow-ups below.)
- **Tests.** Ported: back swipe (`useIosBackSwipe`, document and interactive Back),
  mobile menu motion, route content host, links and search params. New, against
  `examples/billing`: desktop and phone chrome from the manifest (order, active, badge,
  dock with the account, Menu vs Back, title under a sheet), sheets (open in place, close
  back, cold deep link), session restore (`signedOut.usePending`, redirect with `returnTo`),
  settings layer navigation, sidebar width, accent and tint. DuckBug's product chrome tests
  (projects, organisations, caffeinate, layout debug) were not ported.
- **Demo.** `packages/glass-shell/demo` (port 5181) mounts `examples/billing` with
  `createGlassApp`; checked at 1280 (sidebar, sheet), 768 and 390 (header, dock, drawer,
  Back with the parent underneath, sheet over its list). Native iOS/macOS presentation is
  not verified here: it needs the Tauri build of step 4.

### Step 3 review follow-ups (2026-12-08)

The Fable review of the shell (`docs/reviews/step3-followups.md`, now holding only what
waits for step 4, the skill and step 7). Where the result differs from the review or the
plan above:

- **Native tint.** `glass-native` resolves `selectedTintToken` to sRGB itself: it parses
  the token's raw value when it is a colour, otherwise reads the computed `color` of a
  hidden probe beside the anchor (`color(srgb …)`, `rgb()`, `#rgb`/`#rrggbb(aa)`;
  `parseSrgb` is exported). Native falls back to the app tint (`NGBrandColor()`) for tab
  and filter rail selection when there is none. `setTint(light, dark)` takes the dark
  accent too and sends the new `set_tint` command (`allow-set-tint` is in the default
  permission set): on iOS it sets `tintColor` on every window of every scene, as a dynamic
  light/dark colour, and on windows that appear later, so sheets, pickers, menus, the caret
  and alerts stop using system blue. macOS keeps the system accent for those (AppKit
  controls follow the user's accent). The `AccentColor` asset waits for the template
  (step 4). Device behaviour is not verified here; the Objective-C passes
  `xcrun --sdk iphonesimulator clang -fsyntax-only` and `cargo check`.
- **Settings layer.** A route joins the layer with `glassRoute({layer: 'settings'})`
  (inherited by its children). `SectionDef.settings` is deleted rather than wired (review
  item 11's other option): a settings sheet per section is a layer route the page's
  `SettingsButton href` opens. Navigation keeps the layer entry only while the target is a
  layer route, so a link out of the layer is a plain push; history state from an earlier
  layer is ignored on a non-layer route; an entry without state is re-stamped from the
  remembered one. DuckBug's cold-link behaviour is ported: a layer route opened from a link
  renders over its route's `parent` and closes by replacing to it (`replaceOnClose`).
  `useSheet().open` keeps the current history state, so a sheet over the layer keeps it.
- **Routes.** `GlassRouteObject` and the data-router guard (above). `handle` merges up the
  match (section, layout, layer from the nearest ancestor; sheets concatenated).
  `layout: 'immersive'` is dropped from the public type until step 7 needs a thread layout
  (it only set classes). `defineManifest` types routes on section ids.
- **Sheets.** Content is wrapped in `ScrollArea` + `PageContent` unless the sheet says
  `scroll: 'own'`. In development `defineSheet` throws on a parameter the screen already
  uses (`SCREEN_QUERY_KEYS`), `createGlassRoutes` throws on two sheets with one parameter
  along a route chain, and `useSheet` warns when the live route does not list the sheet.
  The wide sheet over the sidebar is DuckBug's behaviour and stays; the default stays
  `wide`, the example's record sheet is `compact`.
- **Scroll ownership.** One CSS rule: `.dg-app-shell__content` scrolls unless it holds a
  `.dg-rail-layout`, an island page container or `[data-dg-fixed-content]` (a page that
  lays out its own fixed regions: a chat, a board). The `MutationObserver` in `AppShell`
  and the root heuristic of the Back underlay are gone, and so are the product selectors
  (`.org-chat`, kanban, project page). Phone scroll bars are hidden on every screen.
- **Back chrome.** The covered screen's chrome is scoped to its own destination
  (`lead.backHref ?? screen.backHref`), so its native bars do not flash on pop. Back
  pushes the parent, as DuckBug does (review item 20, kept).
- **Hooks once.** `NavStateProvider` inside the signed-in shell calls every section's
  `useVisible`/`useBadge` and the account's `useAvatar`/`useSubtitle` once per render;
  sidebar, drawer, dock and account read the result. It sits inside the shell rather than
  `ShellProvider`, so the hooks do not run for a signed-out or standalone screen.
  `useVisible` hides a section's entries; it does not guard the route (the app redirects
  or renders its own denial).
- **Search.** `SectionDef.search` became `dockSearch?: boolean` (`'header'` and `'dock'`
  rendered the same).
- **Canvas.** DuckBug's unified cold-start background is ported as one flat canvas: the
  accent mixed 4% into `#f5f5f7` (light) or 6% into `#101014` (dark, from `accentDark`),
  `--dg-shell-canvas`, painted on `html.dg-shell-canvas` (set while a shell layout is
  mounted, so a standalone sign-in page keeps the kit's own background) with a transparent
  body. The lavender atmosphere gradients are gone. `canvasColors(theme)` returns the same
  two colours as hex for step 4's `index.html` and Tauri `backgroundColor`
  (`SHELL_CANVAS_CLASS` is the class); the default accent gives `#eeeff7` / `#121621`.
- **Names.** Unprefixed custom properties renamed (`--dg-mobile-header-min-height`,
  `--dg-header-toolbar-count`, `--dg-header-action-count`, `--dg-header-trailing-count`,
  `--dg-header-side-width`); the never-set `--removed-body-scroll-bar-size` term
  (react-remove-scroll's, from Gravity) is dropped from the shell. The kit's
  `SideMenuLayout.scss` still reads it with a `0px` fallback. A test keeps every custom
  property and class in the shell's sources under `dg-`.
- **Kit change.** `Filters` in a page `Toolbar` takes the leading room (`flex: 1 1 0`), so
  its strip measures what is left: before, it measured zero beside a search field and
  folded every facet into the launcher.
- **Example.** `examples/billing` is the typical app: facets (`Filters` with status and
  customer), `SearchField`, `ActionsMenu`, a settings gear to a layer route,
  `CreateButton`, `useHeaderTitle` with a hook-driven subtitle and badge, `signedOut` with a
  standalone `/login`, `sidebarFooter`, a compact record sheet with a `useSheetHeader`
  action, and no duplicate group title in the settings pages.
- **Tests.** The shell has 118 tests in 22 files. Ported from DuckBug's `widgets/Layout`
  into `test/native/`: the header (semantic toolbar order and readiness, page actions in
  the scoped header, menu poster and CSS control size, one header across sections and
  history), dock re-tap and native reselect, collapsed rail brand glass, Back underlay,
  phone header Back/Menu/swipe/lead, and the dock's search inset. They mock the plugin's
  React hook and capabilities (`test/native/harness.ts`) and stub image rasters; the
  iPad-only filter rail case and the Assistant's chat toolbar are not ported (no iPad
  detection or chat screen in the shell).
- **Demo.** Checked again at 1280 (toolbar with facets, compact sheet, settings layer),
  768 (phone header with subtitle, dock, nested page with one title) and 390 (dock and
  search, drawer, compact sheet, `/login`).

### Step 4 as built (2026-12-08)

`templates/app` (workspace `@duckbugio/glass-template`, product "Billing", bundle id
`io.duckbug.glass.template`) is the app an agent copies. It imports only public entries;
`npx glass doctor` passes on it.

- **Layout.** `src/main.tsx` (`createGlassApp`), `manifest.ts`, `routes.tsx`, `theme.json`,
  `mock/{api,scenario,session}.ts`, `sections/invoices/*` (page, `InvoiceRow` on the kit's
  `RecordItem` with a leading mark, one `invoiceItems` builder for the row menu and the
  sheet's "…" menu, destructive last, disabled with a description rather than hidden, the
  record sheet, facets), `sections/settings/*` (hub, detail pages, account, plan footer),
  `login/LoginPage.tsx` (standalone, in the shell's `StandalonePage`), `locales/{en,ru}.ts`,
  `scripts/ios-sim.mjs`, `design/{screen.config.json,sections.json,references/}`.
- **States.** Every list has loading, empty, error with retry, filtered-empty and a
  locked/no-access state. `?scenario=loading|empty|filtered|error|no-access|locked|long` (kept
  for the tab's session) or `VITE_SCENARIO` for a native build picks one; the mock data lives
  in `mock/api.ts` alone.
- **Sheets.** A `SheetDef` has no guard field: the sheet's content calls
  `useSheetGuard(dirty)` (glass-shell), which asks "Discard changes?" before a swipe, the
  close button or Escape; the native page sheet asks React first through
  `nativeDismissGuard`. The shell wraps a sheet's content in `ScrollArea` alone.
- **Native projects.** `src-tauri` registers the plugin and the haptics plugin, grants
  `native-glass:default` and the macOS window permissions, opens one Overlay-titlebar
  window with a hidden title and first-mouse clicks, and patches wry from
  `crates/wry` by path (the git-and-tag form for consumers is in `Cargo.toml` and the
  template README). `gen/apple` uses the scene lifecycle, has no `UIRequiresFullScreen` and
  lets iPad take every orientation. The template's `src-tauri` is a Cargo workspace of its
  own and the root workspace excludes it.
- **Theme to native.** `glass native` writes `theme.json` into the `AccentColor` colour set
  (accent / dark accent), `LaunchBackground` (the launch screen) and the window
  `backgroundColor`, all from `canvasColors(theme)` (the template's green gives
  `#ecf1f2` / `#131b1c`). `index.html` is a static splash with no kit class or colour: the
  `glass()` preset puts `<style data-glass="canvas">` and `<script data-glass="theme">` in
  `<head>`, so a cold start shows one surface from the launch screen to the page.
- **Pins.** `@tauri-apps/api` is `~2.12.5` across the workspace (root override), the line
  the plugin's Rust side speaks.
- **Scripts.** `dev` (web, port 5173), `macos` (`tauri dev`), `macos:build`, `ios:sim
  [--device name|udid] [--no-build]`, `doctor`, `native`, `lint`, `test`.

Fixed while running it on devices (the package fixes each with a test):

- The default accent is declared on `:where(:root)` only: `.dg-root` on `<body>` reset the
  app's accent to the kit blue in light, so the native tab bar tint was indigo.
- Native controls stay hidden while the app is starting (`useAppStarting` in
  `useNativeOverlayPolicy`): the filter strip showed over the splash.
- Every accent shade and the action gradients mix from `--dg-accent-tone` (an oklch
  companion of the accent instead of DuckBug's fixed blue stop); the DuckBug theme sheet
  restores the old literals.
- The native sheet's dismiss request is `native-glass:sheet-dismiss-requested` again (the
  React side listened for a `dg-` name, so a guarded swipe closed nothing and asked nothing);
  a contract test reads the plugin's Objective-C for every event the kit listens to.
- A settings page inside a sheet clears the sheet header.
- The phone shell inherits `--dg-safe-left/right`: the shell root zeroes them for the
  desktop shell, which pads itself, so on a closed iPhone Duo the vertical bar covered every
  row's amount.
- A record's grid tracks are `minmax(0, 1fr)`: a long title (`?scenario=long`) pushed the
  amount out of the row instead of ellipsizing.
- A test file inside `src/locales` was bundled as a language chunk by the dynamic
  ``import(`./locales/${language}.ts`)``; the template keeps only languages there.

Verified, with captures in `templates/app/design/references/`:

- **iPhone 17**, light and dark: native tab bar (accent selection and badge), header title
  with subtitle and trailing glass group, filter strip and native filter sheet, search
  circle expanding to a field over the keyboard, native context menu (disabled items with
  descriptions, Delete last), the sheet's "…" menu, the record page sheet with its footer,
  the unsaved-changes guard from the close button and from a swipe, the settings layer and
  hub, a cold start without a flash.
- **iPad Pro 13-inch (M5)**, light and dark, static: sidebar with badge and plan footer,
  toolbar with facets, search, "…", settings and the create button. Not driven by taps.
- **iPhone Duo**: open (rail sidebar and toolbar), half open and closed with the invoice
  sheet kept open across the folds, closed with the native bars in the vertical strip
  beside the page; light and dark.
- **Web** at 1280 and 390, light and dark.
- **macOS**, dark: the debug bundle's window, captured after the step 4 review (below).

Open items of this list were taken up by the review that follows.

### Step 4 review follow-ups (2026-12-08)

The Fable review of the template and the skill (`docs/reviews/step4-review.md`, each
finding with its resolution). Where the result differs from the review or from the list
above:

- **A copy works as the skill says.** The template lints every stylesheet and carries the
  Prettier config; `glass init` renames the copy (package, Cargo, bundle id, Cargo.lock);
  the crate lines are release lines; `AGENTS.md`, the skill install step and one complete
  `design/` ship with it; a CI job copies the template and runs doctor, lint, tests, build,
  `cargo check --locked` and `duckscreen validate`. The path through published packages
  waits for the first publish and tag.
- **Doctor and lint.** `glass doctor` refuses a kvitno-style app (versions, crate sources,
  `index.html`, foreign UI kits, copies of the kit, the skill). The `app` ESLint preset
  forbids hand-built chrome, `react-router`'s `useNavigate`, inline styles, `onClick` on
  intrinsic elements and literal text.
- **Kit and shell.** Standalone pages paint the shell's canvas; `useReturnTo`; a nested
  settings-layer route shows its own title and a leading Back that stays in the layer,
  with close trailing in a phone or native sheet; `SettingsRow` takes an icon, group titles
  are in sentence case, every settings page clears the header by one space and a desktop
  settings page sits in a readable column; native menus draw the kit's artwork on every
  path; the iOS window paints `LaunchBackground` in both appearances; a short native
  sheet's glass covers the footer and dock beneath it; a dated moment uses one 24-hour
  clock; a tab badge is the accent everywhere; the rail shows the app's mark or nothing;
  the web phone header keeps the filter chips out of its fade.
- **Template.** The list sits in `PageContent`; a due invoice is marked in the warning hue;
  one delete dialog for the page; mutations report failure through a toast; settings are a
  usable model; sign-in is a real form; a failed or locked list shows no due count.
  `examples/billing` is now `packages/glass-shell/test/fixtures/billing`.
- **Seen on devices after the fixes.** Web 1280 and 390, iPhone 17, iPad (row tap, row
  "…", sheet close, filter rail and sidebar toggle by taps), iPhone Duo closed and open,
  macOS dark. `templates/app/design/references/README.md` lists every capture with its
  commit and status.

Still open:

- **macOS.** No native sidebar material (the sidebar is HTML). The dark list is recaptured
  from the current build; the light theme, the record sheet, settings (and the desktop
  heading on a destination), "New invoice", sign-in and a pointer drag of the titlebar were
  not seen: each needs a click in the app, and computer-use access to it was not granted.
- **Not reproduced.** The Duo's dark clock (8d) is white in a settled frame with the app
  forced dark on a light system; it is black only mid-fold. A sheet that seemed to ignore
  input was the simulator's display stalling under host load: the app had already
  closed it.
- **iPad split view** at one third was not driven again after the fixes. The iPhone cold
  sign-in is not captured.

Closed in the follow-up pass: the open Duo's ring over "Create invoice" (8c) was UIKit's
legacy lifecycle: the tracked `Info.plist` predated the scene manifest in `project.yml`, so
the status bar stayed horizontal (d3a22b2; `glass doctor` now checks the plist). A desktop
settings destination has Back and its title (685e96f). Filter pickers mark the chosen rows
with a checkmark, natively and in `FilterSheet` (0315978, 80a49a6). A folded search marks a
query that still applies (270bcc5, 44df2bd).

Closed in the second follow-up pass:

- **Search close on iPhone.** The expanded search's close button only blurred the field:
  the text stayed in it and the page kept the query, so the list stayed filtered. Close now
  cancels the search (1626bd0): the field empties and the page hears the empty query at a
  new revision, so a late model echo cannot restore it. The earlier note that the native
  field was emptied was wrong; the logs showed it still held the query.
- **Page cut short after a sheet with a keyboard.** Closing a record sheet while its note
  field still edited could leave the page about 68pt short at the bottom, without its dock.
  With the simulator's hardware keyboard the keyboard collapses to its 68pt shortcut bar,
  and the sheet took the bar away with no final notification. WebKit kept that frame, so
  the main page's visual viewport (and `--dg-visible-height`) stayed 806 of 874pt. A
  closing presentation now ends its editing first, so the keyboard reports leaving.
  Reproduced 4 times in 11 tries before the fix and not in 4 tries after it. The bar can
  appear on a device with a hardware keyboard too; that was not tested.

Closed while migrating kvitno (2026-12-09):

- **Date field in the device's language.** WebKit draws `<input type="date">` and its
  picker in the device's language whatever the page's `lang` says (kvitno sets
  `<html lang="ru">`), so a Russian app on an English iPhone showed "1 Dec 2026" and an
  English calendar. `DatePicker` now writes the day with glass-intl's locale and, in the
  native shells, opens the SDK's `pickDate`: the system calendar with the app's locale
  passed through (e19df85, 16cc6c6). In a browser the browser's input lies invisible
  over the text and opens its own picker, which still follows the browser. Seen on the
  iPhone 17 (en-RU device, template in Russian): "1 дек. 2026 г.", a Monday-first
  "Декабрь 2026 г." calendar, "Очистить", and a picked day back in the field. macOS is
  covered by `tests/AppleInputs.m` (locale, first weekday, one answer), not by a click
  in the app. The chosen day stays black (white in dark): on iOS 27 the inline
  `UIDatePicker` fills it with the label colour whatever the tint, and `UICalendarView`
  does the same; in the glass popover Clear and the arrows take the label colour too.
  Seen on the iPhone 17 with the window tint green all the way up the popover's views
  (logged), with an explicit tint on the picker, with `UICalendarView`, and with an
  opaque popover (Clear and the arrows turn green, the chosen day stays black). The
  picker sets the `setTint` accent itself (today, the month chevron; the plugin's default
  without `setTint`, never the system blue). No public API colours the chosen day.
  AppKit has no tint for `NSDatePicker`: on macOS the calendar keeps the system accent
  (an app's `NSAccentColorName`).
- **No Back and heading on a desktop list below a section root (8e-desktop).** 685e96f
  headed settings destinations only; a list page (contacts opened from the account) hid
  the shell's heading under its toolbar and drew neither. The shell now hands every
  non-root screen's Back and title to the route content, and the page's `Toolbar` starts
  its row with them (4488f9b, f3f5dad); a page's own `BackLink` in that toolbar takes the
  lead's place. A framed page without a toolbar keeps the shell's heading in a row above
  it. Seen at 1280 and 390 on the web with a temporary route; no template screen is
  affected (its only non-root routes are the settings destination and the settings
  layer, both unchanged), so nothing was recaptured. macOS was not driven.

## 5. Replacing Gravity

| Was | Becomes |
| --- | --- |
| `@gravity-ui/uikit` | already gone from DuckBug main; the kit is `glass-ui` |
| `@gravity-ui/icons`, `lucide-react` | `glass-icons` |
| `@gravity-ui/i18n` | `glass-intl` |
| `@gravity-ui/date-utils` | `glass-intl/date` |
| `@gravity-ui/eslint-config`, `prettier-config`, `stylelint-config`, `tsconfig`, `browserslist-config` | `glass-config` |
| classes `g-root`, `g-*`; variables `--g-*` | `dg-root`; `--dg-*` (section 6) |

### `glass-intl`

A small runtime with no dependencies.

```ts
const intl = createIntl({languages: ['en', 'ru'], fallback: 'en', load});
intl.register('en', {'invoices.title': 'Invoices'});   // flat keys, {{param}} interpolation
await intl.prepare('ru'); intl.setLanguage('ru');      // commit only a loaded language
t('invoices.title'); countText('invoices.count', 3);   // .one/.few/.many/.other via Intl.PluralRules
```

- One registry with two layers. Library packages register their `glass.*` keys with
  `intl.registerDefaults(language, dictionary)` in every shipped language (`/date`
  registers `glass.datetime.*`); the app registers its own with `register` and wins on any
  shared key, so it may override a `glass.*` key. Dictionaries load per language as
  chunks. `@duckbugio/glass-intl/testing` exports `checkParity`, which checks key and
  parameter parity across an app's languages.
- Message semantics match `@gravity-ui/i18n` 1.8: `{{param}}`, `$t{key}`
  references one level deep, legacy plural arrays, and an empty form falling back to
  `.other`. The golden values in the tests were recorded from Gravity.
- `/date`: `humanDateTime(ms, {compact})`, `formatDate`, `formatDateTime`, `formatRange`,
  `relativeTime`, `clockTime`, `parseDateInput`, `startOfDay(ms, zone)`, `addDays`,
  `dayStart` (a midnight clock to subscribe to), and `dateTime()`/`ZonedDateTime`, the
  small zone-aware value that replaces `date-utils`' `dateTime`. Date inputs are
  milliseconds, `Date` or a parseable string; DuckBug's seconds-based `formatDateTime`
  and `unixToHumanReadable` stay in DuckBug as one-line wrappers. `/timezone`:
  `guessTimeZone`, `isValidTimeZone`, `listTimeZones`, `zoneOffset`, plus
  `getTimeZone`/`setTimeZone`/`subscribeTimeZone` for the display zone. `/number`:
  `formatNumber` (defaults to the app's locale, not `ru-RU` as in DuckBug),
  `formatCompactCount`.
- Product-specific helpers stay in the app: DuckBug's language list and cookie/storage
  initialiser, `activeTime`, `formatCompactNumber`.
- Deviations from DuckBug that its wrappers absorb in step 7: a date or date-time string
  without a zone (`2026-03-08`, `2026-03-08T09:30`) is a **wall time in the display zone**,
  while DuckBug passed it to `new Date(str)` (UTC for a date, the machine zone for a
  date-time); `formatNumber` defaults to the app's locale, and DuckBug's wrapper pins
  `ru-RU`; `pt` resolves to `pt-PT` only through `createIntl({locales: {pt: 'pt-PT'}})`
  (the bare `pt` tag formats as Brazilian Portuguese). `relativeTime` counts calendar days
  in the display zone from a day on (47 hours back can be "2 days ago", not "yesterday").
- Dates are built on `Intl.DateTimeFormat` with an explicit `timeZone` and millisecond
  timestamps. No `Temporal` at runtime and no polyfill: WebKit support is not a given on
  the minimum OS. Signatures take and return plain values, so the internals can move to
  `Temporal` later without an API change. DST is tested under a non-UTC `TZ`.

### `glass-icons`

- One `GlassIcon` per meaning: `{name, svg, symbol}`: 24 px artwork on one grid and
  stroke, plus the SF Symbol the system draws when artwork cannot be passed.
- Generated at build time into tree-shakeable modules from `icons/*.svg` in the
  repository (seeded from the Lucide drawings DuckBug uses, ISC licence in `NOTICE`, plus
  own drawings). No icon library at runtime.
- Shared meanings are named by meaning (`icons.create`, `search`, `filter`,
  `filterClear`, `settings`, `more`, `close`, `back`, `refresh`, `edit`, `delete`,
  `copy`, `share`, `open`), the rest by drawing. An app adds its own with
  `defineIcon({name, svg, symbol})`; lint forbids any other icon package.
- Native surfaces draw **our artwork** (the kit rasterises the rendered SVG), with
  `symbol` as the fallback, so web and native cannot drift.

### `glass-config`

`eslint` flat config (TypeScript, React, import boundaries, and the kit rules: no raw
`button`/`input`/dialog roles, no `instanceof` on DOM nodes, no platform checks, no
foreign UI or icon imports); `prettier`; `stylelint` (no hex or `rgb()`, no
`env(safe-area…)`, no `100vw`, `:hover` only inside `@media (hover: hover)`, font sizes
in plain `px` or type tokens); `tsconfig` bases; `browserslist`; a Vite preset `glass()`
that wires the Dynamic Type text-scale PostCSS step and the pre-paint theme script; and
the `glass doctor` command (section 8).

- Presets: `app` turns every guard on as an error; `kit` keeps only the ones that apply
  inside a UI kit (`no-foreign-ui`, `no-dom-instanceof`, the router/data/state import ban;
  in stylelint, hover media and font-size units). The
  guards ship as `@duckbugio/glass-config/eslint-plugin` (namespace `glass/`) and
  `/stylelint-plugin`.
- React linting is `eslint-plugin-react-hooks`, which DuckBug did not have: its Gravity
  config carried neither `eslint-plugin-react` nor `eslint-plugin-react-hooks`, so nothing
  DuckBug linted is lost. `eslint-plugin-react` is not added (it does not support ESLint 10).
- `react-hooks/exhaustive-deps` (decision 2026-12-08): an **error in `app`**, with no inline
  waiver since `eslint-disable` is banned; an effect that must not re-run on a value reads it
  through `useEffectEvent`. It is **not in `base` or `kit`**: the kit omits dependencies on
  purpose in 16 places (effects keyed to a sheet's identity, refs and stable callbacks
  passed as props), and a warning that can never be fixed or waived is noise.
- Guards are named by what they protect: no raw controls (`<input type="file|hidden">`
  exempt), no DOM building (`innerHTML`, `document.createElement`, `dangerouslySetInnerHTML`),
  no chrome imports (`@duckbugio/glass-native`, `@tauri-apps/api/window|webview`,
  `@duckbugio/glass-ui/platform`), no kit classes (`g-*`, `dg-*`, `db-*` in strings and
  selectors), no kit tokens (`--g-*`, `--db-*`, reads of `--dg-safe|nav|native-*`,
  declarations of `--dg-*` other than `--dg-accent[-dark]`), no history calls, and platform
  checks flagged by their sources (navigator facts, `__TAURI*__`, the OS plugin, pointer and
  width media, `innerWidth < N`, own detectors), not by names: the kit's own API such as
  `useLayoutMedia().isMobile` is the sanctioned answer.
- `@duckbugio/glass-ui/platform` is for the kit and the shell; apps do not import it (the
  `no-chrome-imports` guard), as section 1 says a page never branches on the platform.
- `index.html` is linted by stylelint through `postcss-html` (style blocks and attributes);
  `glass doctor` adds the check of `class` attributes in a page with no style.
- Browserslist refuses `extends` for packages not named `browserslist-config-*`, so the
  query is exported as an array (`@duckbugio/glass-config/browserslist`) and the README
  shows the one-line query to copy into `package.json`.
- `glass()`, `glass doctor` and `glass native` landed with step 4 (section 4, "Step 4 as built").

## 6. Theming

- **Tokens** are CSS custom properties with the `--dg-` prefix, declared by
  `@duckbugio/glass-ui/styles.css` for light and dark. Classes are `dg-*`.
- **Brand is one input**: `--dg-accent` (optionally `--dg-accent-dark`). The kit derives
  the ramp, text-on-accent, the active filter tint and the focus ring with `color-mix()`;
  `createGlassApp({theme: {accent}})` sets it before first paint and passes the same
  colour to the native tint. An app never forks or overrides kit CSS; it may only define
  fill colours for its own entities from `--dg-fill-*`, never new text colours.
- **Brand literals** where the derivation is not the brand's colour go in the theme's
  `tokens` (both appearances) and `tokensDark`, keyed without `--dg-`:
  `{"tokens": {"filter-rail-accent": "#8839ed"}}`. Values are `#rrggbb[aa]`; the accent,
  status colours and shell measurements have their own keys or none. The Vite preset puts
  them in `<head>` before the first paint and `createGlassApp` keeps a `<style data-glass=tokens>`
  current, both with doubled selectors that outrank the kit's one-class token rules on the
  root and on local `[data-theme]` surfaces. `glass doctor` fails on a name that is not a colour token
  the installed kit declares at theme level. Declaring a kit token in CSS stays a lint error (`glass/no-kit-tokens`).
- **Light and dark**: `theme: 'system' | 'light' | 'dark'` in `/appearance`; the class
  sits on `<html>` and is copied into every native sheet document. Reduce Transparency
  falls back to solid surfaces; Reduce Motion is honoured by the shared motion drivers.
- **Dynamic Type**: text sizes are plain `px` or `--dg-type-*` (body 17, callout 16,
  subhead 15, footnote 13, caption 12). iPhone scales in WebKit; the iPad bundle
  multiplies by `--dg-text-scale` through `glass()`. No fixed height around text.

### Token migration map (for DuckBug's codemod)

| Old | New |
| --- | --- |
| `--db-space-N`, `--db-radius-*`, `--db-control-h-*`, `--db-field-height` | `--dg-space-N`, `--dg-radius-*`, `--dg-control-h-*`, `--dg-field-height` |
| `--db-transition`, `--db-ease*`, `--db-shadow-*`, `--db-surface-raised`, `--db-tooltip-*`, `--db-dialog-dim` | same names under `--dg-` |
| `--db-purple`, `-red`, `-green`, `-orange`, `-blue` | `--dg-fill-accent`, `-danger`, `-positive`, `-warning`, `-info` |
| `--g-color-text-primary`, `-secondary`, `-hint`, `-brand`, `-danger`, `-positive`, `-warning` | `--dg-text-primary`, `-secondary`, `-hint`, `-accent`, `-danger`, `-positive`, `-warning` |
| `--g-color-private-brand-*`, `--g-color-base-brand`, `--g-color-line-brand` | derived from `--dg-accent`: `--dg-accent-N`, `--dg-accent-solid`, `--dg-accent-line` |
| other `--g-color-base-*`, `--g-color-line-*` | `--dg-base-*`, `--dg-line-*` |
| `--workspace-canvas`, `-surface-solid`, `-surface-border`, `-interaction-*` | `--dg-canvas`, `--dg-surface`, `--dg-border`, `--dg-interaction-*` |
| `--workspace-page-inset`, `-content-bottom-gap`, `-control-*`, `-detail-max-width` | `--dg-page-inset`, `--dg-content-bottom-gap`, `--dg-toolbar-control-*`, `--dg-detail-max-width` |
| `--workspace-safe-*`, `--app-safe-*`, `--workspace-visible-safe-bottom` | `--dg-safe-*`, `--dg-visible-safe-bottom` (read-only for apps) |
| `--app-type-*`, `--app-text-scale`, `--app-text-size-adjust` | `--dg-type-*`, `--dg-text-scale`, `--dg-text-size-adjust` |
| `--app-action-cursor`, `--app-disabled-cursor`, `--app-mobile-control-min-hit` | `--dg-cursor-action`, `--dg-cursor-disabled`, `--dg-min-hit` |
| `--app-glass-*`, `--app-nav-*` | `--dg-glass-*`, `--dg-nav-*` |
| `--sheet-inset`, `--sheet-group-bg` | `--dg-sheet-inset`, `--dg-sheet-group-bg` |
| `--native-*` | `--dg-native-*` |
| classes `.db-*`, `.workspace-*`, `.app-mobile-*`, `.sheet-*`, `g-root` | `.dg-*` with the same suffix, `dg-root` |
| `--ui-*` and `--observability-*` names the kit declares (`--ui-accent`, `--ui-card-*`, `--observability-row-radius`, …), class `observability-table*` | `--dg-ui-*`, `--dg-record-*`, `dg-record-table*` (exact keys) |
| `--ui-*` an app screen declares for itself, `--kanban-*`, feature families | keep their names |

The codemod (`glass-config/codemods/apply.mjs`, bin `glass-codemod`) rewrites SCSS, TSX and tests from this
table; the table is a JSON file, the single source for the codemod and this document. One table
serves both the kit's extraction and DuckBug (there is no `--kit` mode). Module keys are per file
where one DuckBug folder split across entries (`shared/lib/layout` goes to the root, `/page` and
`/internal`), and a key that maps to itself keeps a file that stays in DuckBug. A run on a scratch
copy of DuckBug's `src` resolves every `@/shared/*` import and token except the hand edits listed
in `glass-config/codemods/MANUAL-EDITS.md`.

**DuckBug's palette.** The kit derives about 70 accent tokens from `--dg-accent` with
`color-mix()`; with `#9555f6` they land near DuckBug's hand-tuned values but not on them
(light `--dg-text-accent` `#6f32d2` becomes about `#7945c7`). `glass-config/codemods/duckbug-theme.scss`
restores the original literals, plus DuckBug's fluid heading sizes (the kit's are stepped), and
is imported after `styles.css` in step 7. `glass-ui/test/duckbugTheme.test.ts` fails when the kit
derives an accent token the sheet does not restore.

## 7. Router

**`glass-ui` is router-agnostic; `glass-shell` is built on react-router 7 and nothing
else.**

- The kit needs only "make this a real link" and "go there". It reads them from a
  `NavigationContext` (`{linkProps(href), navigate(href, {replace})}`) whose default is
  plain anchors, so it works in the gallery, in tests and in a native sheet document.
- The shell cannot be honestly agnostic: the Back swipe renders the parent route
  underneath, a sheet covers a location, a tab re-tap returns to its root, scroll is
  restored per entry, titles come from route handles. An adapter layer would be a
  second, untested router. DuckBug already runs react-router 7, so the shell ships that
  integration and fills `NavigationContext`.
- Another router means `glass-ui` alone and no shell: documented as unsupported.

## 8. Tauri integration

- **Plugin**: `tauri::Builder::default().plugin(tauri_plugin_native_glass::init())` and
  capability `native-glass:default` on the main window. An app never calls the JS SDK:
  `glass-ui` and `glass-shell` own every call.
- **Capabilities in the template**: `default.json` (`native-glass:default`),
  `macos-window.json` (`core:window:allow-set-theme`, `allow-set-background-color`),
  `mobile.json` (haptics).
- **macOS window**: `titleBarStyle: "Overlay"`, `hiddenTitle: true`, `decorations: true`,
  `acceptFirstMouse: true`. The shell draws the one drag region.
- **iOS project** (`gen/apple/project.yml`): opaque WKWebView, no transparent window,
  resizable scenes (no `UIRequiresFullScreen`) so the foldable and split view work,
  launch screen in the canvas colour, Xcode 26+. Native presentation needs iOS/macOS
  26+; older systems and browsers get the HTML presentation of the same components.
- **Starter**: `templates/app` is a complete app: `src/manifest.ts`, two sections (a
  list with a detail sheet, a settings hub), locales, `src-tauri` as above, tasks for
  web, macOS and the iPhone, iPad and iPhone Duo simulators, and `design/`. Start with
  `npx degit duckbugio/duckglass/templates/app my-app`.
- **`npx glass doctor`**: JS and crate versions match, the capability is present,
  `Cargo.lock` resolves `wry` to the patched source, the project settings above hold,
  `index.html` uses no kit or Gravity classes (`g-root` and the like).

## 9. The patched wry

Live native presentations render app content in child `WKWebView`s that inherit the
root's custom-protocol handlers; upstream wry aborts on their first request. The patch
moves the task registry to the configuration owner: three files, public APIs only
(`crates/wry/PATCH.md`, the former `DUCKBUG_PATCH.md`).

- The patched crate lives in `crates/wry` at the exact upstream version Tauri pins, with
  upstream licences. A consumer adds the `[patch.crates-io]` lines of section 2; nothing
  is copied into the app. Each release states the one Tauri and wry version it supports;
  CI reruns the child-request regression on every bump.
- The regression is `crates/wry-protocol-check` (`cargo run -p wry-protocol-check`, macOS).
- Only wry is patched. DuckBug's separate `tao` patch (cold-start URLs for Live Activity
  taps) is product behaviour unrelated to glass and stays in DuckBug.
- Without the patch the app **aborts**: the first custom-protocol request of a live
  presentation's child `WKWebView` aborts in wry's scheme handler
  (`WryWebView::add_custom_task_key`, see `crates/wry/PATCH.md`), taking the whole process down. So the patch must apply,
  and a missing or stale one must fail the build, not the user's session:
  `tauri-plugin-native-glass` pins `tauri = "~2.12.4"` and carries a guard dependency
  `wry = "=0.57.0"` (the version of `crates/wry`). A Tauri that moves to another wry then
  fails resolution, instead of leaving the `[patch]` unused with only a cargo warning.
  `doctor` also checks that `Cargo.lock` resolves `wry` to the patched source.
- The patch is offered upstream; when a wry release contains it, `crates/wry` and the
  patch lines are deleted in the same release.

## 10. Owner decisions (2026-12-08)

- Public repo `duckbugio/duckglass`, MIT; DuckBug switches to it; Gravity removed entirely.
- npm: the packages are public under the `@duckbugio` scope (the npm org `duckbugio`; owner
  decision 2026-12-09, because `@duckbug` was taken). `@duckbug` may be transferred later;
  there is no plan to switch back now.
- Icons: Lucide drawings (ISC, in `NOTICE`) plus own drawings; SF Symbols as native fallback.
- Kit strings in six languages: en, ru, de, es, fr, pt.
- Short public names (table in section 3).
- The wry patch is kept as a fork in `crates/wry` (offering it upstream is optional, later).
- Path-addressed sheets in DuckBug: clean break to query-addressed, no redirects (the app has
  no real users yet).

## 11. Migration plan

| Step | Work | Done when |
| --- | --- | --- |
| 0. Freeze the contract | These two documents accepted; token map JSON written | owner sign-off |
| 1. Leaf packages | `glass-config`, `glass-intl`, `glass-icons`, `glass-native` (rename of the SDK package), `crates/wry` | each builds and tests alone; `glass-intl` passes DuckBug's i18n and date tests ported as-is |
| 2. `glass-ui` | Move `shared/ui` groups in the order of the table in section 3 (primitives → overlays → lists → filters → settings → states → page frame → native hooks), with their tests; apply the token and class codemod; cut react-query, effector, lucide, lottie | kit unit tests green; `gallery/` shows every component and state, light and dark, at 1280 and 390; no import of a router or data library |
| 3. `glass-shell` | Extract `widgets/Layout` behind the manifest; move Back, covered location, link helpers | shell tests ported (mobile chrome, navigation parity, session restore); a two-section manifest renders correct chrome in the web at 1280, 768, 390 |
| 4. Template app | `templates/app` built only from published entries | runs on web, macOS, iPhone, iPad, iPhone Duo (closed, half open, open); native acknowledgement of tab bar, header controls, filter strip, page sheet; `doctor` passes; captures stored in `design/references/` as the skill's reference screens |
| 5. Skill | `skills/duckglass` and the `design/` config per SKILL-OUTLINE.md | an agent with only the skill and the template adds a third section that passes the audit checklist without a correction about chrome |
| 6. kvitno | Rebuild on the template: manifest, real routes, pages as React from the kit; delete `ios/native-glass`, `src/duckbug-glass-sdk`, `vendor.js`, `duckbug.css`, `mobile-back.js`, `native-chrome.js`, every Gravity class | no file outside `node_modules` duplicates kit code; lint rules of `glass-config` pass; every screen paired with a template reference on each device |
| 7. DuckBug | Switch to the packages (below) | `shared/ui` holds only product components; `widgets/Layout` is a manifest plus product slots; no `@gravity-ui/*` in `package.json`; full test and native QA suites green |

DuckBug is untouched and keeps shipping from its own tree until step 7.

### How DuckBug switches without regressions

1. **Aliases first.** `@/shared/ui/<X>` becomes a one-line re-export of the kit module,
   one group at a time in the order of step 2; the moved files are deleted in the same
   change, so there is never a second copy. The group's tests keep running in DuckBug.
   During the switch DuckBug resolves the packages from a linked duckglass checkout.
2. **Token and class codemod** in one mechanical commit, verified by the capture suite:
   every fixture before and after, no diff beyond antialiasing.
3. **Import codemod** replaces the alias files with package imports and deletes them.
4. **Shell last.** DuckBug's manifest is written from `buildSidebarItems`,
   `getMobileNavigationGroup`, `mobileHeaderLeadNav`, `getMobileBackHref` and
   `mobileSettingsStack`; product pieces (organization switcher, Do Not Disturb, Keep
   Awake, Lottie icons) attach through `account`, `sidebarFooter` and `iconAnimation`.
   Path-addressed sheets become query-addressed.
5. **Gravity removal**: `glass-intl` replaces `@gravity-ui/i18n` and `date-utils` behind
   the unchanged `t`, `countText`, `humanDateTime` names; lint, prettier and stylelint
   swap to `glass-config` with a one-off format commit.
6. **Docs.** `frontend/docs/ui-kit.md` and the generic blueprints are deleted from
   DuckBug in favour of the skill; its `design/` keeps only product decisions, sections
   and product blueprints.

Each step is releasable alone and reverts by reverting one commit.
