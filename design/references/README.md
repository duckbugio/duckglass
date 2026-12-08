# Reference screenshots

The reference screens of an app on duckglass are **the template app's own screens**,
captured on every device. A screen of this product is done when its capture stands next
to the reference at the same device, theme and state.

Captured with synthetic data only. Stored as
`<blueprint>/<screen>-<viewport or platform>-<theme>.png`.

| Blueprint | Screen and state | Fixture or route | Devices | Status |
| --- | --- | --- | --- | --- |
| list-detail-sheet | TODO(step4): list, populated | | web-1280, web-390, macos, iphone, ipad, iphone-duo-closed, iphone-duo-open | to capture |
| list-detail-sheet | TODO(step4): loading, empty, filtered zero, failed | | web-1280, web-390 | to capture |
| entity-detail-sheet | TODO(step4): record sheet over the list | | all | to capture |
| settings-hub | TODO(step4): hub; a destination with Back | | all | to capture |
| settings-form-sheet | TODO(step4): settings layer over the list | | all | to capture |
| short-form-dialog | TODO(step4): "New …"; "Rename" | | all | to capture |
| standalone-page | TODO(step4): sign-in | | web-1280, web-390, iphone | to capture |
| chrome-navigation | TODO(step4): sidebar; phone header with Menu; drawer; dock with search; Back swipe mid-way | | all | to capture |
| menus | TODO(step4): row menu and sheet menu, web and native | | web-1280, iphone | to capture |
| filters | TODO(step4): strip, a facet menu, `FilterSheet`, the iPad rail | | web-1280, web-390, iphone, ipad | to capture |

TODO(step4): fill the file names from `templates/app/design/references` and set each
row to `ready` after opening the screen and seeing the current version of it.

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
