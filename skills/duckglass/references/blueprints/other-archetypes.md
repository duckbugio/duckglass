# Other archetypes: generic rules only

Dashboard, decision queue, board, conversation, browser with a reader. In 0.1 the
template has no reference screen for them and the kit has no dedicated component for a
board or a message thread. These are the rules that hold for any such screen. Before
building one: say there is no reference, ask the owner for the shape, write the
product's own blueprint in the app's `design/blueprints/` (`README.md` here), and build
the content **from kit components and tokens**. The chrome rules do not change: the page
is still `Page` → `Toolbar` → content, the entity still has one row or card, one icon
map and one items builder.

## Dashboard

**Use when** the screen shows numbers and trends at a glance.

| Region | Rule |
| --- | --- |
| Frame | `Page` → `ScrollArea` → `PageContent`; a period control in the `Toolbar` |
| Counters | `StatusCards` when they filter or lead somewhere; never hand-made counter tiles, never `Label: N` |
| Cards | `Card`; a chart is content, with colours from `--dg-fill-*` and text from `--dg-text-*` |
| Entities | An entity shown here uses **the same row or card** as in its own section, from the full record: same name, count and icon |

- The header and Menu stay reachable; jumps happen inside the page's scroll owner.
- A card opens its section or its entity (a real link). Choosing a part of a chart
  scrolls to its card.
- Period controls change the data, not the layout.
- States are per card: a skeleton in the card's shape, empty, partial. A part whose
  data failed with nothing to show is one `FeatureState` (danger, Retry), not a red
  line in each widget and not the server's message.
- Phone: a horizontal strip of cards shows the next card peeking; decoration and
  shadows clip at the screen edge, never at the content edge.
- Must not: a trimmed copy of an entity's row with its own look; a second navigation
  made of cards.

## Decision queue

**Use when** each item waits for the viewer's decision (approve, reply, review).

- It is a list (`list-detail-sheet.md`) whose rows carry the **one** primary `Button`
  for the decision; everything else is in the row menu.
- The row says why it is here (the reason line) and who is in charge (avatar).
- Deciding removes the row in place, optimistically, with a rollback on failure; the
  section's `useBadge` count follows.
- Empty is the good state: say so plainly ("Nothing needs you now"); no create action.
- A decision that cannot be undone is confirmed (`../feedback.md`); one that can is
  not.
- Bulk decisions go through selection (`TableSelection`) and the page's `ActionsMenu`.

## Board

**Use when** items move through stages. The kit has no board component: columns and
cards are the app's content, built from kit primitives.

| Region | Rule |
| --- | --- |
| Toolbar | As any page: scope as the first filter, then filters; search and actions trailing; create last |
| Strip | Columns side by side; the first column aligns to the toolbar gutter |
| Column | Header (name, count through a count slot, column actions in a menu); cards; a composer to add a card |
| Card | One card component for the entity wherever it appears; it opens the entity's sheet (edit in place) |

- **Scroll ownership**: the board owns horizontal panning; each column owns its
  vertical scroll; nothing else scrolls sideways. The page root is marked
  `data-dg-fixed-content` so the shell leaves scrolling to it; a strip at its start
  that should let the Back swipe through is marked `data-yields-back-swipe`.
- The board stays between the header and the dock; dock clearance is reserved once by
  the shell, not repeated inside each column, and not added by the page.
- Tap opens the card's sheet; long press and "…" open the entity menu from its builder,
  the same as in the sheet header.
- Dragging works by pointer and by touch and has a non-drag way (a "Move" menu item).
- Loading: a skeleton of columns ending at the shared bottom gap.
- Phone: one column per screen. Between phone and desktop widths: two columns with a
  column snapping to the edge. Desktop: fixed-width columns. Decide by container
  width, not by device.
- Must not: a page-owned scope selector outside the first filter; a second horizontal
  scroller; cards with their own colours, radii or shadows off the tokens.

## Conversation

**Use when** the content is messages over time: a chat, a comment thread, a read-only
transcript inside a record sheet. The kit has no thread component in 0.1.

- **List then thread.** On a phone the root is the list of conversations; a thread is
  a nested route with Back (`parent`). One menu in the thread header on every device,
  from the conversation's items builder: the same actions as on its list row.
- **The thread lays out its own fixed regions** (messages scroll, the composer stays):
  mark the page root `data-dg-fixed-content`. Keyboard and bottom safe area are still
  the shell's. TODO(step4/7): a kit thread frame (content padding, composer bottom
  inset) is planned; until it exists, ask before building a thread page.
- **Messages are bubbles**, not a flat list: the author's avatar beside the last bubble
  of a run, the time in the bubble's corner, consecutive bubbles of one author grouped.
  Read text is a paragraph in the kit's type (`Markdown` for rich text); monospace and
  `<pre>` are for code and logs only (`CodeBlock`).
- **Composer**: Enter inserts a newline on a phone and Send submits; a new conversation
  opens with the composer focused. The composer is a kit field (`TextArea`), not a
  `contenteditable` of the app's own.
- **Nothing is created before the first message**: opening "New conversation" and
  leaving creates no empty item in the list.
- Waiting, streaming, unread, failed and completed states update in place, without a
  reload; the scroll position holds unless the viewer follows the tail.
- Long threads are virtual (`../performance.md`).
- A transcript inside a record sheet is the same bubbles without a composer, as a
  content block of the sheet.
- Must not: a second slide-out drawer for the conversation list; typing dots as the
  only sign of work; a kind label that repeats the author's name.

## Browser with a reader

**Use when** the items are documents in a tree, read beside it.

- Wide layouts: `SplitPane` with the tree on one side (`SideMenuButton` rows) and the
  reader on the other, on one surface; no second card around the reader.
- Narrow layouts: folders, then a folder's documents, then the document, as separate
  screens with Back (nested routes with `parent`). List position is restored on
  return. Decide by `useLayoutMedia`, never by device.
- The document is content: `Markdown`; its actions are one menu in the header from the
  document's items builder.
- An editor guards Back and the edge swipe with save or discard.
- "Choose a document" (`EmptyState`) only when selectable documents exist.
- Each document has a URL; tree rows are real links.

## For all of them

1. No reference pair is possible in 0.1: say "no reference; checked against kit rules
   only" in the report.
2. Run `../audit.md` in full: composition, kit, behaviour, finish, stability, devices.
3. If the screen needs a piece the kit lacks (a board column, a bubble, a chart frame),
   keep it in the section, single-purpose, built from kit parts, and report the need to
   duckglass.
