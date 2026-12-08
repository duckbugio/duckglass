# Step 2 review (glass-ui): follow-ups after step 3

Fable review of 3d35594..7a8dd93 (2026-12-08). Findings 2, 3, 5, native tint, 768px and the shell CSS contract went
to step 3. Scratch diffs: /private/tmp/claude-501/s/111349766939/scratchpad/diffs/, revtool/.

## P0
1. **Accent recolour.** ~70 literal tokens became `color-mix()` of `--dg-accent-tone`; with DuckBug's `#9555f6` they
   do not reproduce the originals (light `--dg-text-accent` #6f32d2 → ~#7945c7, `--dg-accent-solid` #7c3fe1 →
   ~#834bd8). Keep derivation for new apps; generate a DuckBug theme sheet restoring the original literals; record
   as deviation.
4. **Codemod not mechanical for DuckBug.** `--ui-*` (98+64+21+18 uses) only resolve with `--kit`: move kit prefixes
   (tokens.json:145-153) into the main table or state step 7 runs `--kit` (fix ARCHITECTURE:491). `names.json:159`
   sends `@/shared/lib/layout` to root but most is in `/page` (25 sites): per-file keys. Unmapped: useMediaQuery (25),
   useDebouncedValue (16), clipboard (12), shouldHandleSpaLinkNavigation (4), ObservabilityFilterSelect (3),
   MobileBackUnderlay, MacWindowTitlebar, observabilityFilterOptions. Missing ids useWorkspaceNativeChromeScope,
   workspaceNativeGlassScope (lower-case-leading). Dead keys: useMobileHeaderTitle (:41), WorkspaceList→List (:19),
   WorkspacePageHeader→PageHeader (:12); side effect WorkspacePageSchema→PageSchema. appearance effector stores →
   functions ('auto'→'system') and default imports of TableSelection/Table (15) need a manual-edit list.

## P1
6. **Icon contract.** Props take IconData + separate SF Symbol strings (MobileHeaderAction.nativeSymbol, ActionsMenu,
   SettingsButton, MenuItem.symbol, Button native="plus"); `iconComponent()` discards `icon.symbol`. Attach the
   GlassIcon and default symbols from it, or accept `icon: GlassIcon | IconData`. Ported bug:
   headerActionContext.tsx:57-63 drops nativeSymbol → HeaderActionButton always draws `plus`.
7. **Public surface.** Remove no-op ThemeProvider and duplicate Theme type from root; type Text variant/color and
   MenuItem.theme as unions; document table choice (Table, CardTable, TableSelection, TableBody, withTableSelection);
   Page `workspaceClassName` → `className`-ish; `Mobile*` public names in /page → rename or move to an internal entry;
   put HeaderTitleContext/SheetTitleContext with useHeaderTitle; export prop types for Page, Toolbar, ScrollArea,
   PageContent, SearchField, Filters, DetailSheet, CreateButton, ActionsMenu, SettingsRow, SettingsGroup; drop
   FilterShortcutConfig.legacy/LegacyShortcutScope; remove product keys from FILTER_ICONS and AppIcon.
8. **Filters composition.** Filters should render the `dg-filter-bar` wrapper itself and accept `facets` (derive
   activeCount); keep children for DuckBug.

## P2
9. `.dg-text--header-2` max dropped 36 → 32px (25 DuckBug uses): restore or record.
10. Hover under `@media (hover: hover)`: check iPad with trackpad; record.
11. SectionHeader hides headings equal to HeaderTitleContext on every layout: document.
12. Avatar `src ?? image` precedence flipped: note. 13. TableSelection lost default empty description.
14. globals.scss lost `:not(.project-coder-setup-modal__root)`; `.tabs-neon`, `.data-loader` removed: list for step 7.
15. nativeGlassScope prefix `workspace:`→`dg:`; shell reproduces detailKeys/memoryTab keys and `root:` scope.
16. Leftovers: `.org-chat__thread-scroll` in useRowLongPress.ts:11 (data attribute); `.lazy-lottie-icon__poster`,
    `--lottie-poster` in nativePickerArtwork.ts:20,110, nativeControlArtwork.ts:145 (kit-named hook);
    `data-workspace-create`; `--dg-shell-workspace-top-gap`, `--dg-purple-strong`; db-*/workspace-* keyframes;
    unprefixed `--page-container-padding-top`, `--settings-mobile-hub-width`, `--side-menu-layout-bottom-nav-height`,
    `--status-cards-fade-*`; comments mentioning Gravity/DuckBug/observability. Add a guard: no non-`dg-` class or
    custom property in kit TS/SCSS outside an allowlist.
17. Port nativeSemanticSurfaceOrder.test.ts.
- Inventory of product rules removed from kit files (sticker chip, issue-group-quick-action, knowledge-help,
  task-form-fields, signals/PR toolbars, dashboard-story, project-coder-setup, neon) for step 7.
- Record unlisted deviations: storage keys `dg.appearance.*`, zod FilterShortcutSchema removed, shortcut scope no
  longer includes user/organization.
- Step 4: `@tauri-apps/api` is a hard peer even for web-only use.
