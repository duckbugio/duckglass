# Tauri native glass

An independent Tauri 2 plugin with a framework-neutral JavaScript client and an
optional React adapter. It presents **standard Apple controls** above an opaque
WKWebView. It imports no application routes, stores, CSS, networking or credentials.

The main semantic surfaces are:

- `buttons`: separate `UIButtonConfiguration.glassButtonConfiguration` controls
  on iOS/iPadOS and bordered `NSButton` controls with `NSBezelStyleGlass` on macOS.
- `tabBar`: a standard `UITabBar` on iOS, including iPad. UIKit owns its symbols,
  labels, badges, selection, animation, shape, intrinsic height and safe-area layout.
- `search`: a real `NSSearchField` / `UISearchTextField` inside public native glass.
  Editing, caret, selection, clear action and keyboard focus stay native.
- `textArea` (iOS): a growing `UITextView` on Liquid Glass, for a chat composer. It grows from
  its bottom edge between `minHeight` and `maxHeight`, then scrolls inside.

Button items may also carry a `picker` model. This opens a real system popover
containing a native searchable table; single choice closes it and multiple choice
keeps it open. Groups and disabled choices are supported. These are native
popovers, not `NSMenu`/`UIMenu` presentations or a glass background behind HTML.

There is no custom glass capsule around a menu, no hand-painted selection
background and no replacement of an application's desktop/tablet sidebar.
Toolbar actions should be selected deliberately; content cards and
page backgrounds remain owned by the web interface. Apple recommends sparing use
of glass in the layer for navigation and controls.

## Web scroll edges

`styles/_scroll-edge.scss` (package export `./scroll-edge.scss`) provides the
optional `material($surface, $direction: bottom, $blur: 4px, $fade: 100%)` Sass
mixin for HTML scrollports. It uses one masked backdrop layer with an eased
opacity falloff; it is not UIKit's variable-blur scroll-edge effect. There are
no application tokens, JavaScript measurements or scroll listeners in this layer.
The host supplies its surface color, positions the layer behind controls, and
reserves the header inset in its scrollable content. For a title bar, use a
48px falloff inside the existing header bounds, without extending over stationary
filters. Actual native scroll views should retain the platform scroll-edge effect.

## Install

```toml
[dependencies]
tauri-plugin-native-glass = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.0" }

[patch.crates-io]
# Only needed for live web presentations; see crates/wry/PATCH.md.
wry = { git = "https://github.com/duckbugio/duckglass", tag = "v0.1.0" }
```

```rust
tauri::Builder::default()
    .plugin(tauri_plugin_native_glass::init());
```

Add `native-glass:default` to the capability for the calling window, install
`@duckbugio/glass-native`, and use the framework-neutral controller:

```js
import {mountNavigation} from '@duckbugio/glass-native';
const anchor = document.querySelector('[data-toolbar-action]');
const options = {
  id: 'settings-action',
  presentation: 'buttons',
  compact: true,
  items: [{id: 'settings', title: 'Settings', symbol: 'gearshape'}],
  onAction: () => openSettings(), // The host's original callback, not element.click().
  onActiveChange: (active) => {
    anchor.toggleAttribute('data-native-glass-active', active);
    anchor.inert = active;
  },
};
const controller = mountNavigation(anchor, options);
// The real fallback button carries data-native-glass-item="settings".
controller.update({...options, blocked: hasWebOverlay});
// On unmount: await controller.dispose().
```

The host's stylesheet keeps measurable fallback geometry:

```css
[data-native-glass-active] {
  visibility: hidden;
}
```

`useNativeNavigation(ref, options, enabled)` from the `./react` export returns the
acknowledged native visibility. Keep the HTML controls mounted and make them
inert/hidden only after acknowledgement. On a bridge failure, the controller
removes the native surface and restores HTML.

For `presentation: 'tabBar'`, supply items and the route's `selectedId`. The
controller gates this mode on iOS availability; the host decides which layouts use it. Put the
fallback anchor at the bottom, allow content to extend beneath it, and use
`onLayout({bottomInset})` for a bottom padding/spacer inside the real scroll owner.
The returned inset is measured after native Auto Layout and updates when native
safe areas change. Do not append another safe-area inset or impose item frames,
corner radius, background appearance or a fixed bar height.

`minimized: true` scales the iOS tab bar to 78% width around its safe-content
bottom edge, scaling its height toward 78% while retaining a 44pt minimum touch
height and the original layout inset.
Send this boolean only when scroll intent changes; the host owns scroll detection.
UIKit performs the interruptible 280ms transition, or applies it immediately with
Reduce Motion. This is independent of `compact`, which hides visual tab labels
while preserving their accessibility labels.

Low-level APIs are `getCapabilities`, `setNavigation`, `moveNavigation`, `removeNavigation`,
`focusElement`, `focusNavigationItem`, `openPicker`, `presentSheet`, `pickDate`, `prepareMenuGesture`,
`onInput`, `onAction`,
`onHover`, and `onLayout`.
All commands and events belong to the calling webview. Native keyboard focus
requires a focus-capable control and platform focus interaction.
Frames are CSS logical coordinates with an explicit viewport; never multiply by
DPR. Per-item frames position toolbar buttons; the system ignores them for tabs.
Items support disabled state, disclosure, prominence, font size and optional selection state for toggle buttons.
The host owns routing, modifier-key link behavior, guarded actions and overlays.

`prepareMenuGesture(sheet, onChoice)` arms a native iOS long press from a
touch start in scroll content. Pass the visible bounds of the item in
`sheet.anchor`, and call the returned cancellation function if the touch ends,
moves, or leaves the DOM. UIKit presents the menu and lifts a WebKit snapshot
of the source item; selection runs after UIKit dismisses the menu. Highlight and
dismissal share one live preview. It fades with the system dismissal animator and
releases its pixels on completion so scrolling cannot leave a fixed duplicate.
Check this lifecycle on a QA simulator with the smoke app's `--check-menu-preview`
(see [Checks](#checks)).

## Native input models

```js
const picker = {
  title: 'People',
  multiple: true,
  searchable: true,
  searchPlaceholder: 'Find a person',
  emptyText: 'No matches',
  items: [{id: 'alice', title: 'Alice', group: 'People', selected: true}],
};
// Add `picker` to a button item. The native button opens its own popover.
// onPickerChange receives {surfaceId, itemId, optionId, selected}.
// onPickerOpenChange receives {surfaceId, itemId, open}; use it to load lazy data.
// Update items/loading/emptyText via controller.update(). No networking lives here.
// Omit query for native-local filtering, or provide query + onPickerQuery to control it.
// Per item, selectionMode can be single, multiple or action; default follows picker.multiple.
// Single options are exclusive within their group. Actions do not change selection.

const search = {
  id: 'search',
  presentation: 'search',
  items: [
    {
      id: 'field',
      title: 'Search',
      symbol: '',
      search: {value: '', revision: 0, placeholder: 'Search'},
    },
  ],
  onAction() {},
  onSearchChange: ({value, revision}) => setSearchState({value, revision}),
  onSearchFocusChange: ({focused}) => setExpanded(focused),
};
// focusNavigationItem('search', 'field') focuses the real native editor.
// openPicker(surfaceId, itemId) opens an existing native button's picker.
```

For controlled search, echo each native `value` together with its `revision`.
The bridge ignores text updates older than its current native edit revision.
Intentional programmatic changes use a newer revision; unchanged values retain
the editor and caret. Omitting revision retains unversioned behavior for local
search models, such as the picker’s internal field.

### A growing text field

A `textArea` surface has one item with a `textArea` model: `value` and `revision` as for search,
`placeholder`, `minHeight`, `maxHeight`, an optional trailing `accessorySymbol`, `ghost` words
drawn after the text at an offset, `acceptsFiles`, `disabled` and `concealed`.

- `onTextChange`, `onTextSelection`, `onTextFocusChange` and `onTextHeight` report the editor;
  `onTextPaste` hands over pasted files (at most 4, 16 MiB together); `onTextGhostPress` a tap on
  the ghost words. `focusNavigationItem(surfaceId, itemId)` focuses it.
- The accessory is a drawn symbol only: touches on it pass through to the page's control beneath.
- `disabled` refuses edits and `concealed` hides the field; both keep the keyboard.
- `data-native-keyboard-gap="8"` on an ancestor makes the field, and every native surface inside,
  ride the keyboard at that distance on UIKit's own curve. WebKit resizes its viewport only after
  the keyboard has stopped, so the page gets a `native-glass:keyboard` event on `window` with
  `{overlap, duration}` as it starts; `useCompactViewport` of `@duckbugio/glass-ui` follows it.
- WebKit ends native editing at a tap on the page. `useNativeKeyboardKeeper` keeps the keyboard
  for the buttons around the field.

All input events use the calling webview's scoped `native-glass://input` event.
Mounted controllers validate ownership and suppress edits while blocked. Close and
blur events are delivered while blocked so application state can settle. Hiding or
disposing a surface dismisses its picker and ends editing. Geometry updates reuse
the same native editor and do not replace an unchanged text value or caret.

## Compatibility and lifecycle

- Xcode 26+; native presentation on macOS/iOS 26+. Older OS versions and other
  platforms retain the original HTML interface.
- No transparent window, private API, manual blur/filter, global WebKit keyboard
  workaround or generated Xcode/Swift source injection is needed.
- Standard controls adapt to system accessibility settings, including Reduce
  Transparency, contrast and motion. Test the host's colors in both themes.
- Serialized ownership spans React mount generations; resize/scroll updates are
  coalesced and deduplicated. Tab items persist across geometry updates.
- Pinch zoom suspends native presentation. Native siblings are above CSS portals:
  the host blocks background controls for modals and controls covered by web menus.
  Keep an unobscured native trigger visible while its menu opens below it; keep
  web menu fields as HTML or supply a native picker model. Native activation does not emit DOM outside-click events,
  so the host must explicitly dismiss other menus through its overlay controller.
- Keyboard visibility hides the iOS tab bar; toolbar actions continue to track
  the visual viewport. Focused HTML controls retain DOM focus and keyboard input.
  Their blank host area passes input
  through to the webview; UITabBar descendants retain native hit testing.
- Native views keep weak webview and Rust event sink references. Remove, reload,
  window destruction and application exit clear ownership.
- A standalone UITabBar does not provide UITabBarController's adaptive sidebar,
  search tab, scroll minimization, accessories or separate navigation stacks.
- Web popovers opened by callbacks retain their existing behavior; they do not
  acquire a native popover morph transition.

## Package boundaries

The Cargo crate includes its ARC Objective-C bridge, permissions and MIT license.
Cargo's `cc` chooses the SDK for macOS, iOS devices and simulators. The npm package
ships ESM, declarations and an optional React export without a compilation step.
Both publication payloads are checked by the package check in [Checks](#checks).
Research and implementation provenance are listed in `NOTICE.md`.

Button, search and tab items can also provide `image` with the same bounded local PNG contract. Buttons and tabs render it as a template image, retaining system tint and disabled/selected feedback. `iconSize` optionally preserves the source glyph's point size (1–128). The mount adapter reads `[data-native-icon]` geometry and accepts an optional asynchronous `getItemImage(control, item)` provider; its first successful presentation waits for that surface's artwork before native acknowledgement. Updates, blocking and disposal cancel obsolete waits. The provider stays outside the plugin so application artwork and CSS remain application owned. Dynamic sources inside `[data-native-artwork-animated]` are ignored by the geometry observer; applications should supply their static poster instead.

Button items can provide `indicators: ['attention', 'accent']` for passive native corner status dots. At most two unique kinds are accepted: `attention` uses system red and `accent` uses the system accent. Geometry updates reuse the dots; removing a kind removes its native view. Include the status meaning in the accessible title.

Picker item `image` accepts a local `data:image/png;base64,...` URL (at most 128 KiB, PNG dimensions 1–256 pixels), displayed at 24 pt alongside the native selection indicator. The package does not fetch images. `PickerItem.imageTemplate` defaults to `false`, preserving avatar and other media colors; set it to `true` only for monochrome glyphs that should follow the native row foreground, including disabled and light/dark states. Initial group headings matching the picker title are omitted; later groups retain spaced native headings.

Navigation item `imageTemplate` defaults to `true`; set it to `false` for a full-color avatar. Optional immutable `animation: {frames, duration}` batches contain 2–24 local template PNGs, at most 256 KiB total, lasting 0.1–0.6 seconds. The SDK snapshots and validates each batch once, then sends asset keys with geometry updates. Use a new object to replace a batch. iOS retains up to 32 batches / 8 MiB of decoded artwork for the webview lifetime, released on page reset. Missing or over-budget optional artwork keeps the static icon. UIKit plays selection through public `UITabBarItem.selectedImage` updates; it never rebuilds the tab bar or calls JavaScript per frame. Selection replacement, hiding, backgrounding, disposal and Reduce Motion stop playback and restore the poster.

Set `Picker.dismissOnAction: true` for action menus that close after activation. The default remains false for loading and footer actions; single-choice selections retain their existing close behavior.

Use `PickerItem.separatorBefore: true` for an unnamed, noninteractive native divider before an option. A leading divider is omitted, including when search filters out preceding options.

`Navigation.interactive: false` retains system appearance while passing input through the native host and hiding its accessibility children. It closes active pickers/search focus without dimming or rebuilding controls. An inert DOM ancestor applies this input policy automatically, even before the host application updates its overlay state. Use `blocked` to hide a native surface when an overlay physically covers it.

The mount adapter retains pure CSS translations, tracks their finite animation frames and stops when they settle. Compositor-driven `transform` transitions still run on a different clock than the per-frame geometry IPC, so native controls trail them; hosts should move surfaces carrying native anchors from `requestAnimationFrame` (inline styles), which stays in step like a finger drag. An inline ancestor `transform` change only updates geometry and never re-reads artwork; layout transitions of siblings (an expanding field, an opening rail) are followed until they settle; continuous resizes update geometry every frame and re-read artwork once the size has been stable for 120ms. An inline change limited to an ancestor's `transform`, `translate`, `transition`, `will-change` or corner radius is such a movement. A custom property written with it every frame on an ancestor is one too once the host names it with `declareMotionProperties('--progress')`; any other inline declaration still re-reads artwork. Prefer writing such progress on the element it animates: a custom property on the root restyles the whole document every frame, and the synchronous move waits for that style pass. Scaling/rotation and pinch zoom keep the HTML fallback. Native iOS tab hosts apply the accumulated `translation` separately because their layout spans the whole webview; ordinary native button frames already include it. Scrolling rows still belong in the host application's DOM scroll scope.

When a reveal changes paint and position together, the adapter sends the existing
surface's position before starting the artwork refresh. Pure movement does not
schedule a second full model flush; changed dimensions, visibility and input policy
still take that path. A slow first artwork read cannot hold a subsequent drag or reversal.

Header search (`searchInHeader`) retains one glass material and the same editor while expanding or collapsing. UIKit animates its measured destination over 240ms, reverses from the current presentation when interrupted, and settles immediately with Reduce Motion. Hosts should send the final layout rather than interpolate its width with CSS. The shared search check also verifies intermediate native frames, interruption and material identity.

On iPhone an editing search follows the keyboard natively: as its field becomes first responder the circle grows into a full-width field at the height of the system's floating search field (48pt, never taller than its resting frame) that rises with the keyboard on the keyboard's own curve and duration, then shrinks back to its resting frame as the keyboard leaves. Its text uses the Body style (17pt by default) and follows Dynamic Type, as a system search field does. While it rides the keyboard the native side owns its frame and ignores web geometry, which only learns the keyboard height after it has risen. The iOS tab bar fades with the keyboard rather than vanishing on its first frame. Keyboard geometry follows only `UIKeyboardWillChangeFrameNotification`; show/hide notifications do not start a second transition. Interrupted animations never release native ownership or apply a stale web frame. Exercise dismissal, paired notifications and interrupted transitions with the smoke app's `--check-search-dismissal` and `--check-header-search` (see [Checks](#checks)).

A surface with `dimmed: true` stays visible under a web sheet's dim, non-interactive, with a veil of the same tint (black at 32%) over each control, in the control's shape; the host sets it for controls a half sheet's backdrop covers but its surface does not. The iOS tab bar's `layout` event also carries `platterHeight` and `platterBottom`: the glass platter UIKit floats the items on, in CSS pixels, so a search docked beside the bar can take its exact height and bottom edge.

For animated overlays on macOS and iOS, `MountOptions.getPresentation(anchor)` can provide its current viewport `clip` and `dimProgress` (0 to 1). Call `syncNavigationPresentation()` after updating the host animation frame. The plugin intersects the external clip with any enclosing clip region and updates the existing native host without serializing the controls again. Even an empty clip retains native paint ownership. AppKit and UIKit clip a retained surface through view bounds, preserving live material sampling without ancestor layer masks. On iOS, backdrop progress drives the button and search veil directly; it does not alter UIKit's tab bar material. The application decides which surfaces lie behind its overlay and controls their interactivity separately.

When `getCapabilities()` reports `moves: true`, a pure translation of an applied surface takes a fast path. The mount adapter sends `moveNavigation({id, generation, frame, translation, viewport})` from the mutation that moved the ancestor, in the same frame and without waiting for a response. The command carries no items, so the bridge skips artwork validation, model diffing and native layout; it only repositions the host (the full-webview host of a iOS tab bar follows `translation`). Sets and movements share one monotonic `sequence`: native ignores an older movement and restores the newest position after a late set. Size, visibility or model changes still use `setNavigation`. Geometry is snapped to the 1/64 px layout grid first, so float noise in rects read through a fractional translation (369.99997 for 370) never reads as a size or model change. A bridge that rejects movements makes the adapter fall back to full updates.

Header hosts can retain a semantic surface ID across route changes. Every mount
gets a monotonic generation: visibility can carry over immediately, while input
waits for the new model acknowledgement. Native generation changes reset search
edit revisions and dismiss the previous owner's editing/picker state. Late events
from previous generations cannot activate the replacement.

An ancestor marked `data-native-edge-epoch` explicitly opts its leading control
into the iOS edge adapter. A native pan accepts only that host and initial x ≤ 24
CSS pixels; DOM touches retain their existing scroll owners. `onInput` exposes
normalized `edgeSwipe` phases with epoch, gesture ID, CSS point and elapsed
milliseconds. Share the host's navigation controller, cancel stale epochs and
respect modal blocking. Removing/replacing the host emits a final cancellation;
retaining it as an inert navigation background keeps an already claimed pan alive.

### Clip regions

Native controls draw above the whole web view, so no CSS `overflow`, `clip-path` or stacking order
reaches them. Mark an ancestor with `data-native-clip` to bound the controls inside it the way
overflow clipping bounds web content: each native host is clipped to the region's border box. A
control partly or wholly outside the region stays mounted rather than falling back to HTML, so a
region that grows frame by frame (a previous screen uncovered by a navigation pop, a drawer
revealing its toolbar) only moves the clip: no artwork is read again and no native view is
rebuilt. Inline geometry declarations on the region itself (`width`, `height`, `inset`, `top`,
`right`, `bottom`, `left`) count as such movements, and the region's own resize is not observed.
`overflow` on the region still clips its HTML fallbacks.

```html
<!-- The uncovered strip at the leading edge; its width follows a drag. -->
<div data-native-clip style="position: fixed; inset: 0 auto 0 0; width: 120px; overflow: hidden">
  <nav><!-- native tab bar anchor --></nav>
</div>
```

A successor mounted with the same surface ID inherits the visible native host together with its
own clip, so a screen that moves between a clip region and the open page (the destination of a
completed pop) hands its controls over without a gap. iOS and macOS clip through a pass-through
container's bounds, never an ancestor layer mask, so glass keeps sampling what lies behind it.
This rectangular clip does not model the rounded silhouette of an overlapping HTML sheet.

### Live web presentations

`acquirePresentation()` creates an owned same-origin child document above the page's native
controls. Keep React and native-bridge callbacks in the parent realm, portal the overlay into
`lease.document`, call `lease.update({frame, radius, dark, visible, material, regions})`, then
`lease.show()` after geometry and native controls are ready. `lease.close()` releases the host.
Geometry uses the child document's CSS coordinates and visual viewport, including keyboard
pan and resize. The application keeps these measurements current.

On iOS, the child WKWebView is transparent and an owned, directly masked system material
samples the live page below it. On macOS, public WKWebView APIs do not expose a transparent
page canvas: only the owned WK layer is masked to the surface and optional `regions`
(`{frame, radius}`, at most 64). Its interior remains opaque. Include portal menus, tooltips
and toast bounds in those regions so they remain visible outside the primary surface.
The full viewport and DOM event space remain intact on both platforms; native child controls
are unmasked siblings and retain their system glass. No ancestor of a native control is masked.

Live presentations need the narrowly patched Wry from this repository for inherited
custom-protocol requests from plain WKWebView children; see `crates/wry/PATCH.md`.
The plugin does not replace Wry's asset transport or add private WebKit transparency setters.

### Date picker

`pickDate({value, locale, label?, clearTitle?, anchor?})` shows the system calendar for a date
field in the app's locale, where `getCapabilities().datePicker` is true: an inline
`UIDatePicker` in a popover on iOS (a popover on the phone too) and a calendar `NSDatePicker` in
a popover on macOS. WebKit's own `<input type="date">` and its picker follow the device's
language whatever the page's `lang` says. `value` is a `YYYY-MM-DD` day (null opens on today);
`locale` is BCP 47 and sets the month names and the first weekday. It resolves when the popover
closes with `{type: 'picked', value}`, `{type: 'cleared'}` (the optional `clearTitle` button) or
`{type: 'cancelled'}` when the day did not change. On iOS today and the month chevron take the
app accent from `setTint` (light and dark), or the plugin's default accent without one; iOS 27
fills the chosen day with the label colour (black, white in dark) whatever the tint, and the glass
popover draws Clear and the arrows in it too. AppKit has no tint for `NSDatePicker`: on macOS the
calendar keeps the system accent, which an app sets with `NSAccentColorName` in its bundle.

### System sheets

`presentSheet({actions, cancelTitle, anchor, title?, message?, style?})` resolves with the chosen
action's ID, or `null` when dismissed. The default `actionSheet` uses `UIAlertController` anchored
to the opening control's viewport rectangle; `style: 'alert'` centers a confirmation and supports
`preferred` for its default action. On iOS 17.4 and later, `style: 'menu'` invokes a system
`UIControl` context menu from the same anchor, with each action's SF Symbol beside its title.
Actions keep their supplied top-to-bottom order even when the menu opens upwards. A zero-size
anchor places the menu at a pointer or long-press location.
Earlier versions fall back to an action sheet. Destructive and disabled actions use system
treatment. Tapping outside dismisses the menu; alert and action sheet styles append the named
cancel action. iOS only; check `getCapabilities().sheets` and keep the HTML menu or dialog elsewhere.

### Semantic iOS header and filter rail

`mountNavigation` accepts `presentation: 'header'` with a `header` model and
leading/trailing items, or `presentation: 'filterRail'` with intrinsic items.
Each surface has one anchor. On iPhone, a child `UINavigationController`
owns the title, grouped bar items, and the `UISearchController` presented from
its navigation item. UIKit manages the search button, its transition, and
dismissal. The webview remains in its existing controller. On iPad, the
standalone navigation bar and sibling UIKit buttons use the host edges and
`header.controlSize` geometry (44 CSS pixels by default). UIKit lays out and
scrolls the filter rail and keeps its offset between model updates. These
capabilities are available on iOS 26 and later. Picker and search events use
the same scoped generation as other surfaces. React owns routes and
interactive back navigation.

`presentation: 'segmented'` provides a SwiftUI horizontal tab strip with native
scrolling, separate count badges, and a Liquid Glass background on iOS, iPadOS,
and macOS 26 or later. Items with `placement: 'trailing'` are native actions;
other items use `selected` and optional `badgeText`. Retain the web fallback
where the `segmented` capability is unavailable.

## Checks

Run from this folder on a Mac with Xcode 26+; `<udid>` is an explicit QA simulator.

```sh
npm test                                   # guest SDK unit tests (Vitest, jsdom)
cargo test --lib && cargo fmt --check      # Rust side
cargo run -p wry-protocol-check            # patched Wry child-request regression (repository root)

# AppKit control geometry and interaction, without Rust dependencies
xcrun --sdk macosx clang -Werror -fobjc-arc -fmodules -fblocks -mmacosx-version-min=12.0 \
  tests/AppleInputs.m -framework Foundation -framework WebKit -framework QuartzCore \
  -framework AppKit -o .tmp/input-checks && .tmp/input-checks

# Public-API smoke apps for macOS and the iOS Simulator
python3 examples/build-smoke.py macos .tmp
python3 examples/build-smoke.py ios .tmp
xcrun simctl install <udid> .tmp/NativeGlassSmoke-iOS.app
xcrun simctl launch --terminate-running-process --console-pty <udid> \
  io.duckbug.nativeglass.smoke --check-menu-preview   # or --check-search-dismissal, --check-header-search

# Publication payloads
npm pack --dry-run && cargo package --allow-dirty --no-verify
```
