# Popups and feedback

Tooltips, popovers, help, confirmations, toasts and inline errors. All from
`@duckbugio/glass-ui` unless noted.

## Which one

| Need | Component | Not |
| --- | --- | --- |
| The name of an icon-only control; the full text of a clipped value | `Tooltip` with `openDelay={TOOLTIP_OPEN_DELAY}`; its `className` only lays out the anchor | Native `title=` on an element |
| A little related content or a few controls at a trigger | `Popup`, `Disclosure` | An absolutely positioned block |
| Explanation of a field or a toolbar | `FieldHelp` beside the field; `HelpButton` (`/page`) in a toolbar | A text pill, an extra toolbar row |
| A short form | `Dialog` (`blueprints/short-form-dialog.md`) | A popover with a submit |
| Deletion | `ConfirmDeleteModal` | `window.confirm` |
| Another decision that cannot be undone or starts work | `ConfirmDialog` | A custom dialog |
| A transient result | `useToaster().add({name, title, theme})` | An inline banner |
| A message in a form | `Alert` by tone | A coloured paragraph |
| A failed region | `DataFetchError` with retry | An empty state; a toast only |
| A feature's state | `FeatureState` (`states.md`) | A line of text |

## Tooltips and popovers

- Anchored; they flip to stay on screen and never cover their trigger.
- Close on outside tap and Escape; focus returns to the trigger.
- **Nothing needed to act lives only in a tooltip**: touch has no hover.
- A tooltip has no interactive content.
- Every icon-only control has a `label` (its accessible name) and a tooltip.

## Confirmations

- Only for what cannot be undone, starts work, or affects other people.
- **The title is the question, with the object and a count**: "Delete 3 invoices?",
  "Send 12 reminders?". Counts through `countText`.
- Body: the consequence in one sentence, only when the title does not say it.
- **One primary button, named with the verb**: "Delete", "Send". Cancel is the outlined
  secondary button (`cancelLabel`).
- Danger tone (`confirmTone="danger"`) only on a destructive confirm.
- **One dialog per decision**, shared by the row menu, the sheet menu and any button:
  mount it once next to the entity and open it from the items builder.
- Every confirmation is the kit's dialog on every platform. Never `window.confirm`,
  never a hand-made alert.
- While the action runs: `loading` on the confirm; a failure shows in the dialog
  (`error`) and the dialog stays.

```tsx
<ConfirmDialog open={open} onOpenChange={setOpen}
    title={countText('invoices.delete.title', ids.length)}
    confirmLabel={t('common.delete')} cancelLabel={t('common.cancel')} confirmTone="danger"
    loading={pending} error={error} onConfirm={remove} />
```

## Toast or inline

| Result | Where |
| --- | --- |
| A background action succeeded and nothing on screen shows it | Toast |
| An action succeeded and the screen shows the change | Nothing more |
| A field or a form failed | `Alert` in the form; the values stay |
| An action on a row failed | On the row (`role="alert"`); the row stays |
| A region failed to load | `DataFetchError` |
| A lasting condition (a limit, offline) | `Alert` at the top of the affected region |

- **A write the user started never fails silently.**
- A toast never holds the only copy of an error the viewer must act on.
- One payoff per action: not a toast and a state change saying the same thing.
- Toasts stay reachable above every modal; dismissing one keeps the dialog or sheet
  beneath open. The shell mounts the toaster: do not add a provider or a second stack.

## Form errors

- A field's message stands under the field; the field's height does not change.
- The form's failure is an `Alert` above the footer; the dialog or sheet stays open
  with its values.
- Validation speaks the interface's language: what to enter, not which rule failed.

## Focus and keyboard

- Escape closes the top layer only.
- Focus goes to the first field of a form and returns to the trigger on close. The kit
  does both when the trigger is a kit control; do not move focus by hand.
- A guarded or pending form may reject dismissal; it keeps its content mounted until
  the transition ends.

## Devices

| | Desktop web, macOS | Phone web | iPhone, iPad |
| --- | --- | --- | --- |
| Dialog | Centred; primary last | Bottom sheet, actions stacked full width | UIKit page sheet, content-sized detent; the 540 pt form width on iPad |
| Confirmation | Centred dialog | Bottom sheet | The kit's bottom sheet, never the centred system alert |
| Menu, popover | Anchored popup | System-style menu for actions; a sheet for choices | System menu; sheet for choices |
| Tooltip | On hover and focus | None: the name must be reachable another way | None |
| Toast | The shell's stack | The same, clear of the dock | The same |

## Must not

- `window.confirm`, `window.alert`, `title=` on an element.
- A custom dialog, `role="dialog"`, `createPortal` for an overlay.
- A confirmation for something that can be undone, or for every action.
- "Are you sure?" as a title; "OK" or "Yes" as the confirm button; two primary buttons.
- A different confirmation for the same decision from another entry point.
- A toast as the only sign of a failure; a toast repeating what the screen shows.
- An inline banner for a transient result; a coloured paragraph as a message.

## Acceptance

1. Every icon-only control has a name and a tooltip; no `title=` on an element.
2. Every destructive action: counted title, verb button, one primary, the same dialog
   from each entry point.
3. Trigger the success and the failure of each action: feedback appears once, in the
   place of the table above.
4. Keyboard: Escape closes the top layer only; focus returns to its trigger.
5. On a phone: every name a tooltip gives on desktop is reachable without hover.
