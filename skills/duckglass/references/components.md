# Components by need

The one lookup: need → component → what not to write. If no row fits, stop and ask; do
not build a local piece. Props are in the package types; usage to copy is in the
template app (`templates/app/src`).

Entries (import from an entry, never a deep path):

| Short | Import from |
| --- | --- |
| root | `@duckbugio/glass-ui` |
| page | `@duckbugio/glass-ui/page` |
| filters | `@duckbugio/glass-ui/filters` |
| settings | `@duckbugio/glass-ui/settings` |
| date | `@duckbugio/glass-ui/date-picker` |
| media | `@duckbugio/glass-ui/media` |
| markdown | `@duckbugio/glass-ui/markdown` (peers `react-markdown`, `remark-gfm`, `prismjs`) |
| appearance | `@duckbugio/glass-ui/appearance` |
| haptics | `@duckbugio/glass-ui/haptics` |
| shell | `@duckbugio/glass-shell` |
| icons | `@duckbugio/glass-icons` |
| intl | `@duckbugio/glass-intl`, `/date`, `/number`, `/timezone` |

Not for app code: `@duckbugio/glass-ui/platform`, `@duckbugio/glass-ui/internal`,
`@duckbugio/glass-native` (lint fails). `@duckbugio/glass-ui/native` is for kit authors; an
app that seems to need it has found a kit gap: ask.

## Page and layout

| Need | Use | Do not use |
| --- | --- | --- |
| A page | `Page` → `Toolbar` → `ScrollArea` → `PageContent` (page) | Own frame, second scroller, local gutters, `toolbarOverlay={false}` on a list page |
| Page title and status line | `useHeaderTitle(title, subtitle?)` (page) | A heading in the body that repeats the header |
| A page with a side rail | `RailLayout`, `SideIsland`, `ResizeHandle`, `useRailWidth` (page) | A fixed-position panel |
| A tree or folder list beside a reader | `SplitPane` (page) with `SideMenuButton` rows (root) | A second surface around the detail |
| A settings hub or settings page | `SettingsHub` → `SettingsIdentity`, `SettingsGroup`, `SettingsRow` (settings) | A private column of nav rows, an own heading |
| A settings page with side navigation on desktop | `PageContainer` + `SettingsSideStackLayout` + `SettingsNav*`, `SettingsSection`, `SectionHeader` (settings) | `SideMenuLayout` directly |
| Layout primitives | `Flex`, `Box`, `Card`, `Divider` (root). `Flex gap` counts 4 px steps of the spacing scale (`gap={2}` is 8 px, `gap={4}` 16 px); a string is CSS as written | `div` with inline layout styles |
| Scroll-edge fade, divider, scale in app SCSS | `@use '@duckbugio/glass-ui/scss'`: `scroll-edge-*`, `divider-*`, `scale-*` | A hand-written `linear-gradient` mask or blur |

## Toolbar and header

| Need | Use | Do not use |
| --- | --- | --- |
| Filters | `Filters facets onClear` (filters) | Page-owned pills, menus or selects |
| Search | `SearchField` (page) | A search field in the page body |
| The create action | `CreateButton label onClick` (page) | A button in the body; a second primary action |
| Other page actions | `ActionsMenu label items` (page); related ones in `HeaderActionGroup` | A custom toolbar button or capsule |
| Section settings | `SettingsButton label href` (page) to a `layer: 'settings'` route | A gear that navigates to another section |
| Help | `HelpButton` (page) in a toolbar, `FieldHelp` (root) beside a field | A text pill, an extra toolbar row |
| An action registered from a page or sheet | `useHeaderAction(action)`, `HeaderToolbarAction` (page) | A button placed with `position: fixed` |
| A sheet's title, subtitle and header actions | `useSheetHeader({title, subtitle, actions})` (shell) | A header drawn inside the sheet content |

## Actions

| Need | Use | Do not use |
| --- | --- | --- |
| Button | `Button` (root). `tone`: `primary` (one per view), `secondary`, `tinted` (the step of a list row), `ghost`, `danger`, `success`. `size`: `sm` 32, `md` 40, `lg` 48. `href` makes it a link; `loading`; `native` for a stationary action that should be a system control | Raw `<button>`, two primary buttons in one view |
| Icon button | `IconButton` with `label` (its accessible name) | A button with only an icon child and no name |
| Clickable surface (a row, a card, a title) | `Pressable` (root): the kit's cursor and focus ring, no look of its own | `div` with `onClick`; `Pressable` with a label and button chrome (that is a `Button`) |
| Link | `Link` (root), or any control with `href` | `onClick` navigation without `href` |
| Row actions | One primary `Button` at most; the rest in `RowActionsMenu items label` (root): the "…" with a pointer, the long press on touch | Several buttons in a row, hover-only actions, a shorter list for the row |
| Entity actions in a sheet or header | `ActionsMenu` (page), fed by the same items builder | A second hand-written list |
| Any other menu of actions | `DropdownMenu presentation="actions"` (root) | A hand-made popover list; a `DropdownMenu` of actions without `presentation` |
| Floating group of actions over content | `ActionIsland` (root) | A sticky block with its own gradient |

## Lists and content

| Need | Use | Do not use |
| --- | --- | --- |
| A list of records | `RecordList items renderItem rowLink activeId footer` with `RecordItem title trailing` (root); loading `RecordListSkeleton`; next page `InfiniteListFooter` as `footer` | Own table or row grid; a row that opens a sheet without a link |
| A table with columns, selection, bulk actions | `TableSelection` (`variant="records"`), `CardTable`, `useTableSelection` (root); loading `RecordTableSkeleton` | A hand-made table |
| A list of cards (settings items, integrations) | `ItemCardTwoRows` with `leading`, `corner`, `MetaRow`/`MetaInline`/`MetaValue`, `EnabledIndicator` (root); loading `ItemCardTwoRowsSkeleton` | A `Label` "On/Off", a card with its own frame |
| Grouped rows (settings, facts, action rows, short lists) | `SettingsGroup title hint` → `SettingsRow left right href destructive` (settings). A control in `right` (switch, field, select, date) is named by the row's `left` with no prop, and a tap on the row reaches it; a button keeps its own text as its name. `iconTone` draws the icon white on a coloured tile: on every row of a list or on none, never to say a state. `SettingsNavRow` takes the same `icon` and `iconTone` (a tile on the phone's hub, a plain icon in the side menu), and a section of the manifest has its `iconTone` for the "Menu" page. `SettingsGroup prominent count action` heads a page's section: a large name, its number, a link | A `dl`, a local `__group` block |
| A named block in a sheet | `SheetSection`, `SheetFact` (label, value; `stacked` for a long value) (root) | Per-feature fact rows, titled outline cards |
| Raw key and value data | `SheetData` (root) | A JSON `<pre>`, a `<details>` |
| Next page | `InfiniteListFooter count hasMore fetching loadMoreError loadMore` (root) | Own "load more" |
| Pull to refresh | `ScrollArea onRefresh` (page) or `TableSelection onRefresh`; pages only. The app's mascot goes in `PullRefreshIndicatorContext` once, at the root | `PullToRefresh` inside a sheet |
| Summary counters that filter | `StatusCards` (root) | Hand-made counter tiles |
| A summary of the list's money or share (one figure, a progress bar, short facts) | `SummaryCard` (root): `title`, `value`, `progress` (`start` and `end` caption the bar: the done part and the whole), `lines` (a line with `value` is a row below a hairline, its figure at the end: the overdue part) | A `Card` with `Text` inside and app padding |
| A group of rows under a heading on a page | `RecordList title aside` (root): the group's name and its one figure | `Text as="h2"` above a list, a `Card` around rows |
| A box around content | `Card` (root); `padding` is `md` by default, `none` for rows that draw their own | `className` or a CSS module for its padding |
| Badge, status | `Label` (tone by meaning), `StatusDot`, `EnabledIndicator` (root) | A coloured `span` |
| Tags | `CompactTags` (root) | A wrap of hand-made chips |
| Person | `Avatar`, `AvatarStack`; with a state on its corner `AvatarMark` (root) | `img` with a radius; a state icon beside an avatar |
| Text | `Text` (`variant`, `color`) (root); rich text `Markdown`, code `CodeBlock` (markdown) | Regex Markdown parsing; read text in `<pre>` |
| Copy a value | `CopyTextButton`, `CopyInput` (root) | An own clipboard button |
| Share a link (a menu item "Share", a public page) | `share({url, title, anchor})` (root): the system share sheet in the native shells, Web Share in a browser that has it, the clipboard elsewhere; resolves `'shared' \| 'copied' \| 'cancelled'` (toast "Link copied" on `copied`) | `navigator.share` or a platform check in app code |
| Images and files full screen | `MediaViewer` (media) | A `Dialog` holding an `<img>` |
| Icon | `Icon` / an `icon` prop with a `GlassIcon` (icons) | Inline `<svg>` for a meaning, another icon package |

## Tabs and choices

| Need | Use | Do not use |
| --- | --- | --- |
| Views of a page ("To me", "I owe") | `PageTabs value items aria-label` (page), the first child of `Toolbar`; the view lives in the URL (`?tab=`) | `TabList` in a `Toolbar`, `TabList` in the page body, `role="tablist"` by hand |
| Tabs inside content that is not a page (a gallery, a settings card) | `TabList` + `Tab` (root) | A row of buttons |
| Two to four modes of one view | `SegmentedRadioGroup` (root) | Tabs, a row of buttons |
| Parts of a sheet | Rows that open their own sheet (`sheets.md`) | Tabs in a sheet |
| A count in a pill or tab | The component's count slot; text through `countText` | `Label: N` |

## Overlays

| Need | Use | Do not use |
| --- | --- | --- |
| A record or an editor | a `defineSheet` sheet (shell); `DetailSheet` (page) only where no URL is wanted | A centred dialog for long detail; a page that replaces the list |
| A short form (2 to 6 fields) | `Dialog.Form title open onOpenChange` ending with `Dialog.Footer`; or `Dialog open onClose` with `Dialog.Header`, `Dialog.Body`, `Dialog.Footer`, `Dialog.CancelButton` (root) | A wrapper over `Dialog`, a new `role="dialog"`, a full sheet for a rename |
| Deletion | `ConfirmDeleteModal` (root) | `window.confirm` |
| Another decision | `ConfirmDialog` (root) | A custom dialog |
| Actions floating over a scrolling sheet | `SheetFooter` (root) | A sticky block |
| Tooltip | `Tooltip` with `openDelay={TOOLTIP_OPEN_DELAY}` (root) | Native `title=` |
| Popover, disclosure | `Popup`, `Disclosure` (root) | An absolutely positioned block |
| Toast | `useToaster().add({name, title, theme})` (root) | An inline banner for a transient result |

## Forms

| Need | Use | Do not use |
| --- | --- | --- |
| Text | `TextInput` (`hasClear`), `TextArea` (`autoGrow`; `view="title"` for a name edited in place, `view="message"` for a chat's field); `DebouncedTextInput` for filters; `InputWithClear`, `TextAreaWithClear` | Raw `input`, `textarea` |
| Choice | `Select` (`filterSheet` for a long list), `RadioGroup` | Native `select`, choice cards |
| On/off, consent | `Switch` as a row of a `SwitchGroup title hint` | A loose switch with text; `Checkbox` for a setting |
| Several of many in a table or list | `Checkbox` | `Switch` for row selection |
| Number on a scale | `Slider`, `DiscreteSlider`, `RangeSlider` | Own range input |
| Date | `DatePicker` (date); in filters `FilterDateRange` (filters) | Shows the day in the app's language; in the native shells it opens the system calendar in the same locale. Named by `aria-label` or `aria-labelledby`; inside a `SettingsRow` the row label names it with no prop |
| Required mark | `RequiredMark` | An asterisk in the label text |
| A message in a form | `Alert` (tone by meaning) | A coloured paragraph |
| Steps | `Stepper` | Numbered headings |

All fields share the 44 px height; state never changes it. Every text field has a short
placeholder. A form ends with `Dialog.Footer`. Form shapes: `blueprints/`.

## States

| Need | Use | Do not use |
| --- | --- | --- |
| Empty, zero matches, not found, no access | `EmptyState title description actions` (root); the section icon arrives by context | A mascot, a generic picture, plain text |
| A feature's state where its result will stand | `FeatureState icon title description action tone` (root) | `EmptyState` inside content, a coloured paragraph |
| Loading | A skeleton with the loaded layout (`Skeleton` and the `*Skeleton` components), `role="status"`; `EmptyState loading fill` for a whole region | A spinner in place of a layout |
| Failed request | `DataFetchError description onRetry fill` (root); `useLoadTimedOut` for a load that never ends | An error shown as empty; the server's text |
| Inline progress | `Loader`, `Spin`, `Progress`; `Button loading` | A custom spinner |
| A crash | the shell's `ErrorBoundary` and `RouteErrorPage` already wrap routes | An own boundary per page |

## Tokens

Use the token, never the literal. An app reads tokens; it declares none except through
`theme.accent` (`theming.md`).

| What | Token | Values |
| --- | --- | --- |
| Spacing | `--dg-space-1` … `--dg-space-6` | 4, 8, 12, 16, 20, 24 px |
| Radius | `--dg-radius-2xs`, `-xs`, `-sm`, `-md`, `-lg`, `-xl`, `--dg-radius-pill` | 4, 8, 12, 16, 22, 30 px; pill |
| Control height | `--dg-control-h-s`, `-m`, `-l`; `--dg-field-height` | 32, 40, 48 px; fields 44 px |
| Touch target | `--dg-min-hit` | 44 pt minimum on touch |
| Page gutter | `--dg-page-inset`, `--dg-content-bottom-gap` | 12 px ≤480, 16 px ≤768, 20 px above |
| Text colour | `--dg-text-primary`, `-secondary`, `-hint`, `-accent`, `-danger`, `-positive`, `-warning`, `-info` | The only text colours |
| Surface | `--dg-canvas`, `--dg-surface`, `--dg-border`, `--dg-surface-raised` | Page, card, border, raised control |
| Interaction | `--dg-interaction-hover`, `-selected`, `-pressed`, `-focus` | Rows and controls |
| Fill | `--dg-fill-accent`, `-danger`, `-positive`, `-warning`, `-info` | Fills, dots and charts; never text |
| Type | `--dg-type-body` 17, `-callout` 16, `-subhead` 15, `-footnote` 13, `-caption` 12; `Text variant` | Plain `px` otherwise |
| Motion | `--dg-transition`, `--dg-ease`, `--dg-ease-drawer` | |
| Cursor | `--dg-cursor-action`, `--dg-cursor-disabled` | Every clickable surface |

Read-only families an app must not read or set: `--dg-safe-*`, `--dg-nav-*`,
`--dg-native-*` (lint fails): they are the shell's.

**Snapping.** A value between steps rounds up between blocks and down inside an inline
group (an icon and its text). A radius at or above half the height is the pill. A nested
corner is the outer radius minus the inset. An optical 1 to 3 px nudge carries a
one-line comment saying why.

**Colour meaning.** Danger: stopped or failed. Warning: limit or risk. Positive: ready
or accepted. Info: new. Accent: needs a decision. Neutral controls use plain text colour.

## A new component

Proposed, never slipped in. Show the need, the nearest kit piece and why it cannot do
the job, and a small single-purpose proposal; wait for the answer. A piece only one
section needs lives in that section and is built **from kit components and tokens**
(a chart, an editor, a board card are content, not chrome). A prop that serves one
caller is a new component proposal, not a flag. A piece two sections need is a kit
request to duckglass, not a copy.
