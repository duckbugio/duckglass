# States

Five states of a region that are never confused, plus the state of a feature. Each one
is built and **reached**, not assumed.

## The five

| State | When | Component (`@duckbugio/glass-ui`) | Says |
| --- | --- | --- | --- |
| Loading | The first load, nothing to show yet | A skeleton with the loaded layout, `role="status"`; `EmptyState loading fill` for a whole region with no known layout | Nothing |
| Empty collection | A successful load returned nothing and no filter is on | `EmptyState` with the section icon | What appears here; the create action when the viewer may create, else who can |
| Filtered zero | A successful load, filters on, no match | `EmptyState` | Nothing matches; one `Button` that resets the filters |
| Failed | The request failed and there is nothing to show | `DataFetchError description onRetry` (`fill` for a whole region) | What failed, in the interface's words; Retry |
| No access | The viewer may not see it | `EmptyState` | What is missing and who grants it |

Rules that keep them apart:

- **Empty only after a successful load.** A failed request with nothing to show is the
  failed state with Retry, never "nothing here yet". An error line and an empty state
  are never on screen together.
- **Failed with records on screen** is an `Alert` above them (or a toast for a
  background refresh); the records stay.
- **"Nothing found" never shows while loading**, and revalidation never puts a skeleton
  or an empty state over data already on screen.
- **Filtered zero never offers "create"**; an empty collection never offers "reset".
- **The interface's words, not the server's.** `description` says what could not be
  loaded; a raw "Unauthorized" or a stack is never shown.
- **A load that never ends** becomes the failed state: `useLoadTimedOut` (20 s).
- **The section icon** of `EmptyState` comes from the manifest through context; do not
  pass an illustration, a mascot or a generic search picture.
- **Empty content stays in the content region**: the toolbar and header do not move.
- **"Choose an item"** (a split view with nothing selected) only when selectable items
  exist.

## Loading

- The skeleton has the loaded row's tracks, heights and action footprint, in the same
  scroll and inset, so nothing jumps when data arrives (`performance.md`). The kit's
  `RecordListSkeleton`, `RecordTableSkeleton`, `ItemCardTwoRowsSkeleton`,
  `SearchFieldSkeleton`, `FilterOptionsSkeleton`, `SideIslandSkeleton` already match
  their components; for your own row compose `Skeleton` blocks in the row's layout.
- When the record's layout changes, redraw its skeleton with it.
- Inline progress: `Button loading`, `Loader`, `Spin`, `Progress`. Never a spinner in
  place of a layout.
- A route that is being loaded shows the shell's fallback; a page does not add its own
  full-screen spinner.

## Inside a sheet

| State | Use |
| --- | --- |
| Loading the record | A skeleton of its groups when the layout is known, else `EmptyState loading fill`; the header shows the kind until the record names itself |
| Failed to load | `DataFetchError` with retry in the body; the header stays |
| Not found, no access | `EmptyState` with the section icon |
| A group with no content | Leave the group out. No heading above "nothing" |
| An empty list among other groups | Left out; one quiet row only when the reader would wonder. Never `EmptyState` or a sentence in a card there |

## Feature state

Content that depends on a feature being on, or on work that takes time, shows its state
**as a block in the place of the content**, never as a line of text:

```tsx
<FeatureState icon={...} title="..." description="..." action={<Button>...</Button>} tone="neutral" />
```

`tone`: `neutral`, `progress`, `danger`.

| State | Icon | Text | Action |
| --- | --- | --- | --- |
| Off | The feature's icon, muted | What turning it on gives, one sentence | Turn it on, or open where it is turned on |
| Not available | The same | Why, and what would make it available | None, or a link |
| In progress | Progress | What is being done; when to expect it | None; it updates without a reload |
| Failed | Danger tone | What failed | Retry or the next step |
| Ready | Not a block: the content | | |

- One block per region. It keeps the place of the content closely enough that the
  layout below does not jump when it resolves.
- The action is one `Button`, or a pair (the primary and its alternative); never a third.
- Only where a result is expected. A feature that is merely off on a record still in
  progress is a fact row with the value "Off", not a block.
- Not `EmptyState` (an empty region or page), not `Alert` (a message in a form). A local
  block with an icon and a sentence is a `FeatureState` in disguise.
- A dashboard chapter whose data failed with nothing to show is one `FeatureState`
  (danger, Retry) in its body, not a red line in each widget.

## Other states to build

| State | Rule |
| --- | --- |
| Next page | `InfiniteListFooter`: loading, then retry on failure |
| Saving | `Button loading` on the submit; the form stays until the request ends |
| Save failed | `Alert` in the form right above the footer; the values stay |
| A row action failed | On the row (`role="alert"`) or a toast; the row stays |
| Optimistic change | The viewer's own action updates at once and rolls back with a message |
| Disabled action | In the menu, `disabled` with the reason (`menus.md`); a disabled button never stands alone without a reason near it |
| Long text | Every label with a long value: ellipsis or wrap, never under a control |
| Largest text size | Rows grow, nothing clips |
| Offline or a limit | `Alert` at the top of the affected region while it lasts |

## How to reach each state

Give every section a way to open each state without touching real data: a fixture or a
scenario switch of the app's mock data layer (`?scenario=loading|empty|filtered|error|
no-access|long`). Capture each at 1280 and 390 in both themes.

In the template: `?scenario=loading|empty|filtered|error|no-access|locked|long`, kept for
the tab's session (`?scenario=` goes back to the normal data); a native build takes
`VITE_SCENARIO=<name>`, e.g. `VITE_SCENARIO=empty npm run ios:sim`. The switch is
`src/mock/scenario.ts`; the mock data lives in `src/mock/api.ts` alone, and
`InvoicesPage.tsx` renders each state.

## Accessibility of states

Loading regions carry `role="status"`, failures `role="alert"`. Status is never colour
alone: pair it with an icon or a word.

## Must not

- An error shown as empty; an empty state while loading; both at once.
- A spinner where a skeleton with the layout belongs.
- A mascot, a generic illustration, plain grey text as a state.
- A state as a line of text where a block belongs; a coloured paragraph.
- The server's message as the text of a failure.
- A state that was written but never opened.
