# Reference screenshots

The reference screens of an app on duckglass are **the template app's own screens**,
captured on every device. A screen of this product is done when its capture stands next
to the reference at the same device, theme and state.

Captured with synthetic data only. Stored as
`<blueprint>/<screen>-<device>-<theme>.png`, devices `web` (1280), `web-mobile` (390),
`macos`, `iphone`, `ipad`, `open-duo`, `half-open-duo`, `closed-duo`.

| Blueprint | Screen and state | Fixture or route | Devices | Status |
| --- | --- | --- | --- | --- |
| list-detail-sheet | list, populated: `list-web-*`, `list-web-mobile-*`, `list-iphone-*`, `list-ipad-*`, `list-open-duo-*`, `list-closed-duo-*` | `/invoices` | web-1280, web-390, iphone, ipad, iphone-duo-open, iphone-duo-closed | to check |
| list-detail-sheet | list, populated | `/invoices` | macos | to capture |
| list-detail-sheet | filtered: `filtered-iphone-light`; search: `search-iphone-light`, `search-keyboard-iphone-light` | `/invoices` with the Status facet set; the search circle | iphone | to check |
| list-detail-sheet | loading, empty, filtered zero, failed | `?scenario=loading`, `empty`, `filtered`, `error` | web-1280, web-390 | to capture |
| list-detail-sheet | record sheet across the folds: `sheet-open-duo-light`, `sheet-half-open-duo-light`, `sheet-closed-duo-light` | `/invoices?invoice=<id>` | iphone-duo | to check |
| entity-detail-sheet | record sheet over the list: `record-iphone-*`; unsaved changes: `discard-guard-iphone-dark` (close button), `swipe-guard-iphone-light` (swipe) | `/invoices?invoice=<id>` | iphone | to check |
| entity-detail-sheet | record sheet over the list | `/invoices?invoice=<id>` | web-1280, web-390, macos, ipad | to capture |
| settings-hub | hub: `hub-iphone-*`; a destination with Back: `destination-iphone-dark` | `/settings`, `/settings/profile` | iphone | to check |
| settings-hub | hub; a destination with Back | `/settings`, `/settings/profile` | web-1280, web-390, macos, ipad, iphone-duo | to capture |
| settings-form-sheet | settings layer over the list: `settings-layer-iphone-*` | `/invoices/settings` | iphone | to check |
| settings-form-sheet | settings layer over the list | `/invoices/settings` | web-1280, web-390, macos, ipad, iphone-duo | to capture |
| short-form-dialog | "New invoice" (no "Rename" in the template) | `/invoices`, the create button | all | to capture |
| standalone-page | sign-in | `/login`, after signing out | web-1280, web-390, iphone | to capture |
| chrome-navigation | drawer: `drawer-iphone-dark` | `/invoices` | iphone | to check |
| chrome-navigation | sidebar; phone header with Menu; dock with search; Back swipe mid-way | `/invoices`, `/settings/profile` | all | to capture |
| menus | row menu: `row-menu-iphone-*`; sheet menu: `sheet-menu-iphone-*`; facet picker: `filter-picker-iphone-light` | `/invoices`, `/invoices?invoice=<id>` | iphone | to check |
| menus | row menu and sheet menu | `/invoices` | web-1280 | to capture |
| filters | strip, a facet menu, `FilterSheet` (on the iPhone see `menus/filter-picker-iphone-light` and `list-detail-sheet/filtered-iphone-light`) | `/invoices` | web-1280, web-390 | to capture |
| filters | the iPad rail | `/invoices` | ipad | to capture |

Files are in `templates/app/design/references/<blueprint>/`, named
`<screen>-<device>-<theme>.png`; `*` stands for `light` and `dark`. Set a row to `ready`
after opening the screen and seeing the current version of it.

Status is `ready` only after someone opened the screen and saw the current version of
the reference in it; a file that exists is `to check`.

## This app's own references

A section the owner named as a model for a product blueprint is captured the same way
and listed here.

| Blueprint | Screen and state | Fixture or route | Status |
| --- | --- | --- | --- |

## Missing fixtures

References with no scenario yet.

| Reference | Scenario to write | States |
| --- | --- | --- |
