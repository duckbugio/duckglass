# Reference screenshots

The reference screens of an app on duckglass are **the template app's own screens**,
captured on every device. A screen of this product is done when its capture stands next
to the reference at the same device, theme and state.

Captured with synthetic data only. Files are in `design/references/<blueprint>/`, named
`<screen>-<device>-<theme>.png`; `*` stands for `light` and `dark`. Devices: `web` (1280),
`web-mobile` (390), `macos`, `iphone`, `ipad`, `open-duo`, `half-open-duo`, `closed-duo`.

**Status.**

- `ready`: someone opened the screen in the build named in `commit` and saw this capture
  in it.
- `defect (<id>)`: the capture shows a known defect, named by its finding in
  `docs/reviews/`. Do not pair a screen against it.
- `to check`: the file is from an older build than the one that last changed the screen.
- `to capture`: no file yet.

`commit` is the duckglass commit the captured build was made from.

| Blueprint | Screen and state | Files | Devices | Commit | Status |
| --- | --- | --- | --- | --- | --- |
| list-detail-sheet | list, populated | `list-web-*`, `list-web-mobile-*` | web, web-mobile | 6b94bea | ready |
| list-detail-sheet | list, populated | `list-iphone-*` | iphone | 6b94bea | ready |
| list-detail-sheet | list, populated | `list-ipad-*` | ipad | 6b94bea | ready |
| list-detail-sheet | list, populated, closed | `list-closed-duo-*` | closed-duo | d3a22b2 | ready |
| list-detail-sheet | list, populated, open: the header's controls in the vertical bar | `list-open-duo-*` | open-duo | d3a22b2 | ready |
| list-detail-sheet | list, populated | `list-macos-dark` | macos | 80a49a6 | ready |
| list-detail-sheet | list, light | | macos | | to capture |
| list-detail-sheet | loading, empty, filtered to zero, a long list | `loading-*`, `empty-*`, `filtered-zero-*`, `long-*` | web, web-mobile | 6b94bea | ready |
| list-detail-sheet | failed, no access, locked | `failed-*`, `no-access-*`, `locked-*` | web, web-mobile | 1c5cd5b | ready |
| list-detail-sheet | filtered; search folded, its circle marked | `filtered-iphone-light`, `search-iphone-light` | iphone | 44df2bd | ready |
| list-detail-sheet | search with the keyboard, drawn with the Dynamic Island | `search-keyboard-iphone-light` | iphone | 80a49a6 | ready |
| list-detail-sheet | record sheet across the folds | `sheet-open-duo-light`, `sheet-half-open-duo-light`, `sheet-closed-duo-light` | open-duo, half-open-duo, closed-duo | d3a22b2 | ready |
| entity-detail-sheet | record sheet over the list | `record-web-*`, `record-web-mobile-*` | web, web-mobile | 6b94bea | ready |
| entity-detail-sheet | record sheet over the list | `record-iphone-*`, `record-ipad-light` | iphone, ipad | 6b94bea | ready |
| entity-detail-sheet | history | `history-web-*`, `history-web-mobile-*`, `history-iphone-dark` | web, web-mobile, iphone | 6b94bea | ready |
| entity-detail-sheet | unsaved changes from the close button and from a swipe | `discard-guard-iphone-dark`, `swipe-guard-iphone-light` | iphone | d3a22b2 | ready |
| entity-detail-sheet | record sheet | | macos | | to capture |
| settings-hub | hub; preferences | `hub-web-*`, `preferences-web-*` and their `web-mobile` pair | web, web-mobile | 9955e7f | ready |
| settings-hub | a destination with Back | `destination-web-mobile-*` | web-mobile | 9955e7f | ready |
| settings-hub | a destination with Back and its heading | `destination-web-*` | web | 685e96f | ready |
| settings-hub | hub; a destination with Back | `hub-iphone-*`, `destination-iphone-*` | iphone | 6b94bea | ready |
| settings-hub | hub; a destination | | macos, ipad, iphone-duo | | to capture |
| settings-form-sheet | settings layer over the list, its entry | `settings-layer-web-*`, `settings-layer-web-mobile-*` | web, web-mobile | 9955e7f | ready |
| settings-form-sheet | settings layer, a nested step: Back leading, close trailing | `settings-layer-iphone-*` | iphone | 9955e7f | ready |
| settings-form-sheet | settings layer | | macos, ipad, iphone-duo | | to capture |
| short-form-dialog | "New invoice" | `new-invoice-web-*`, `new-invoice-web-mobile-*`, `new-invoice-iphone-*` | web, web-mobile, iphone | 6b94bea | ready |
| short-form-dialog | "New invoice" | | macos, ipad | | to capture |
| standalone-page | sign-in | `login-web-*`, `login-web-mobile-*` | web, web-mobile | 6b94bea | ready |
| standalone-page | sign-in, cold | | iphone, macos | | to capture |
| chrome-navigation | phone drawer | `drawer-web-mobile-*`, `drawer-iphone-dark` | web-mobile, iphone | 6b94bea | ready |
| chrome-navigation | collapsed rail | `rail-ipad-*` | ipad | 6b94bea | ready |
| chrome-navigation | Back swipe mid-way | | iphone | | to capture |
| menus | row menu; sheet menu | `row-menu-web-*`, `sheet-menu-web-*` | web | 6b94bea | ready |
| menus | row menu; sheet menu | `row-menu-iphone-light`, `sheet-menu-iphone-light` | iphone | 6b94bea | ready |
| menus | row menu; sheet menu | `row-menu-iphone-dark`, `sheet-menu-iphone-dark` | iphone | 9955e7f | ready |
| menus | row menu | `row-menu-ipad-light` | ipad | 6b94bea | ready |
| menus | facet picker, a checkmark on the chosen row | `filter-picker-iphone-light` | iphone | 80a49a6 | ready |
| filters | a facet menu | `facet-menu-web-*` | web | 6b94bea | ready |
| filters | `FilterSheet`, one row chosen | `filter-sheet-web-mobile-*` | web-mobile | 80a49a6 | ready |
| filters | a facet menu from the rail | `facet-menu-ipad-light` | ipad | 6b94bea | ready |

## This app's own references

A section the owner named as a model for a product blueprint is captured the same way
and listed here.

| Blueprint | Screen and state | Files | Devices | Commit | Status |
| --- | --- | --- | --- | --- | --- |

## Missing fixtures

References with no scenario yet.

| Reference | Scenario to write | States |
| --- | --- | --- |
