# Performance and layout stability

Nothing jumps and nothing leaks. A claim about speed comes with a measurement.

## Layout stability

- **A skeleton equals the loaded layout**: the row's tracks, heights and action
  footprint, in the same scroll and inset, with `role="status"`. Shared anchors (the
  toolbar, the first row, the header controls) drift at most 1 px between loading,
  loaded, empty and failed states.
- **Fixed boxes** for avatars, state icons, badges and counters; the slot exists when
  it is empty, so one marked row never shifts the titles.
- **Late header actions and native controls do not move the title or the content**: the
  web anchor stays mounted and holds the space. Register toolbar items unconditionally
  and disable them, rather than mounting them when data arrives.
- **Revalidation keeps the shown rows.** No skeleton and no empty state over data
  already on screen.
- **The viewer's own action updates at once** and rolls back with a message on failure.
- **Scroll is kept.** Back restores it (the shell does); a refresh and an insert above
  the viewport keep the first visible row in place; closing a sheet returns to the same
  position with the same filters.
- **Opening and closing a sheet does not shift the page beneath.**
- **A feature state block keeps the place of its content**, so the layout below does
  not jump when it resolves.
- **The first frame** matches the theme and the canvas (the template's `index.html`
  pre-paint block); the splash is the shell's startup boundary. Do not add a loader of
  your own to `index.html`.

## Keys

- `key` is the entity id; a composite of group and id when an entity appears twice.
- Siblings of different kinds in one parent each carry their own prefix
  (`invoice-${id}`, `customer-${id}`), never a bare value another sibling may also
  produce.
- Never an index, `Math.random()` or text. Skeleton rows and fixed steps may use an
  index, with a comment.
- The console of every screen opened shows no "same key" warning.

## Re-renders

- A list row is `memo`; its props are the record and stable callbacks.
- Items builders are hooks or pure functions called once per list or per open menu, not
  rebuilt inside every row render.
- Context values are memoised. What you pass to `useSheetHeader`, `useHeaderAction` and
  `Filters facets` is memoised or made of primitives; a new object each render
  re-registers chrome every time and, on a native shell, redraws the bar.
- Server data is read from the data layer, not mirrored into component state.
- The manifest's `use*` hooks run on every shell render: subscribe to a store
  (`useSyncExternalStore`), never fetch or compute a list there.
- Evidence comes from the React Profiler, never from a guess.

## Subscriptions and events

- A section subscribes to live data in one hook, mounted once by its page, for what is
  visible.
- A live event invalidates or patches the one query it concerns, never the whole cache.
- Polling only for a short operation with a known end, stopped when it ends; never
  beside a live channel that carries the same data.
- **Every listener, observer, timer and subscription is removed in the cleanup of the
  effect that added it.** No duplicate handler after going away and back.
- `react-hooks/exhaustive-deps` is an error in the `app` preset. An effect that must
  not re-run on a value reads it through `useEffectEvent`; do not drop the dependency.
- Navigation listeners (`popstate`, touch, `hashchange`) do not exist in app code at
  all (lint).

## Lists

- The kit's table virtualises above its threshold (about 100 rows). A hand-made list
  that can exceed 100 items is a defect twice: it should be a kit list, and it must be
  virtual.
- Cursor pagination with `InfiniteListFooter`; the next page appends and keeps scroll.
- Images in rows have fixed boxes; avatars go through `Avatar`.

## Native surfaces

- **A surface that carries native controls is never moved by a stylesheet `transform`
  transition or a keyframe animation.** WebKit runs those off the main thread while
  native controls follow by per-frame messages, so they visibly trail. The kit's sheets,
  drawer and Back swipe use its own motion drivers; an app does not animate their
  ancestors. Route content has no opacity or scale transition of the app's.
- **A native surface that owns its frame is not resized on every web update**: the bar
  redraws and flickers. Symptoms come from unstable registration (a new `actions` node,
  a changing `label`, a toolbar item mounted and unmounted): stabilise the inputs.
- Boxless hosts (`display: contents` wrappers of the shell) take no clipping, transform
  or geometry-dependent decoration from app CSS.
- Check tab changes and Back frame by frame on the simulator when chrome was touched.

## Bundle and start

- Import from package entries; they are tree-shakeable. Icons are one module each.
- Heavy optional entries (`/markdown`, `/media`, `/date-picker`) are imported where
  used; split pages with `React.lazy` in the route's `element` (`shell.md`).
- No second UI kit, icon set, date library or i18n runtime in the bundle. A 1 MB vendor
  file built from another checkout is the failure this stack exists to prevent.
- Locale dictionaries load per language (`intl.load`), not all at once.
- Data for the first screen: show a stored copy without a skeleton and revalidate in
  the background, if the app's data layer persists. Never persist tokens, secrets or
  another account's rows; drop the store on sign-out.

## Checks

| Rule | Check |
| --- | --- |
| Cleanup of listeners, timers, observers | `design/scan.json` rules `listener-or-timer`, `observer`: read each hit for its cleanup |
| No duplicate handlers | Navigate away and back three times, fire one event, count calls |
| Keys | scan `unstable-key`; no "same key" warning in the console |
| Mirrored server state | scan `state-from-query`, then read |
| Re-renders | React Profiler on: typing in search, opening the sheet, one live update |
| Virtual lists | The largest fixture: bounded DOM rows |
| Layout shift | duckscreen `shift.mjs --url <scenario> --anchors "<toolbar>,<first row>"` per scenario (loading, empty, error): score 0, drift ≤ 1 px |
| Skeleton equals loaded | The loading capture next to the populated capture |
| Scroll kept | Open a record far down the list, close, refresh, go Back: same first visible row |
| Native flicker | Simulator: switch tabs, open and close a sheet, go Back; watch the bars |

Every row that applies to the section has a result or a "not run, because" in the
report. A visible jump, a duplicate handler, lost scroll or polling beside live data is
a high-severity finding.

## Must not

- A spinner replacing a layout; a skeleton of another composition than the loaded one.
- A toolbar item, header action or badge that appears after data loads and pushes its
  neighbours.
- An index key; a key that two kinds of sibling can share.
- A listener without cleanup; an interval that outlives its screen.
- State that mirrors the data layer.
- A CSS transition on a wrapper of the page, the toolbar or a sheet.
- "It feels faster" without a number.
