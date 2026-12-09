# Short form dialog

**Use when** a task is two to six fields and a submit: create, rename, add. **Not
when** the form is long or has groups (`settings-form-sheet.md`), or it is a decision
with no fields (`../feedback.md`, confirmations). A short form is **never** a full
sheet.

Blocks: `../feedback.md`, `../copy.md`.

## Reference

- "New invoice" of the template: `templates/app/src/sections/invoices/NewInvoiceDialog.tsx`,
  opened by `CreateButton` in `InvoicesPage.tsx`; the new draft opens in its sheet. The
  template has no "Rename" in 0.1.
- Captures in `templates/app/design/references/short-form-dialog/`.

## Anatomy

All from `@duckbugio/glass-ui`.

| # | Region | Component | Holds |
| --- | --- | --- | --- |
| 1 | Shell | `Dialog.Form title open onOpenChange` (or `Dialog open onClose`), opened by state from the action. Never a wrapper component over it, never a new `role="dialog"` | |
| 2 | Header | `title` of `Dialog.Form` (`Dialog.Header caption`) | The title names the result: "New invoice", "Rename invoice" |
| 3 | Body | The children of `Dialog.Form` (`Dialog.Body`): `TextInput`, `TextArea`, `Select`; labels above; a `placeholder` on every text field; `RequiredMark`; `FieldHelp` beside a field; `Alert` for a message | The fields, in the order they are filled |
| 4 | Footer | `Dialog.Footer`: `Dialog.CancelButton`, then one primary `Button` | Primary last on desktop; stacked full-width in a sheet |

```tsx
<Dialog.Form title={t('invoices.newTitle')} open={open} onOpenChange={close}>
    <Select label={t('invoice.customer')} value={[customer]}
        options={CUSTOMERS.map((name) => ({value: name, content: name}))}
        onUpdate={([next]) => next && setCustomer(next)} />
    <TextInput label={t('invoice.amount')} placeholder={t('invoice.amountPlaceholder')}
        inputMode="decimal" value={amount} onUpdate={setAmount}
        onKeyDown={(event) => event.key === 'Enter' && submit()} />
    {error ? <Alert theme="danger" message={error} /> : null}
    <Dialog.Footer
        textButtonCancel={t('common.cancel')} onClickButtonCancel={() => close(false)}
        textButtonApply={t('invoices.createAction')} propsButtonApply={{disabled: !valid}}
        onClickButtonApply={submit} loading={pending}
    />
</Dialog.Form>
```

`Dialog.Form` is the titled form: it draws the shell, the header and the body. The
longer form is `Dialog open onClose` with `Dialog.Header caption subtitle actions`,
`Dialog.Body` and `Dialog.Footer` (children may replace its two buttons:
`Dialog.CancelButton`, then one primary `Button`).

`Dialog.Form` renders no `<form>`: Enter submits only through the last field's
`onKeyDown`, as above. `Alert` themes are `info` (default), `success`, `warning` and
`danger`. The template's `NewInvoiceDialog.tsx` is this snippet with its state: `close`
refuses dismissal while the request runs, a failure sets `error`, success closes the
dialog and opens the new draft in its sheet (`?scenario=save-error` fails the first
create).

## Behaviour

- **Title and submit**: "New invoice" → "Create". "Add customer" → "Add". Editing →
  "Save". The menu item or button that opens the dialog uses the same verb.
- **Submit** shows `Button loading`; the dialog stays until the request ends; a failure
  is an `Alert` in the body and the values stay.
- **Focus** goes to the first field and returns to the trigger on close.
- **A lone field** of a dialog titled by its action ("Rename") has no visible label:
  the title names it. The label stays as the accessible name and the placeholder says
  what goes in.
- **A condition of the submit** (a consent) stands right above the footer.
- **A guarded or pending form** may reject dismissal.
- **Created**: the new record appears in the list in its place, or its sheet opens;
  the dialog closes; nothing else announces it. A toast only when the screen does not
  show the result.
- **One dialog per form**, mounted once next to the entity and opened from every entry
  point (toolbar, row menu, sheet menu).
- The dialog has no URL. A form that must be linkable is a sheet.

## States

| State | Shows |
| --- | --- |
| Idle | Fields with placeholders; primary enabled when the form can be submitted, or enabled with validation on submit |
| Invalid | A message under the field; the field's height unchanged |
| Submitting | `Button loading`; fields stay; dismissal may be rejected |
| Failed | `Alert` above the footer; values stay |

## Devices

| Desktop web, macOS | Phone web | iPhone, iPad | iPhone Duo |
| --- | --- | --- | --- |
| Centred; primary last | Bottom sheet, 10 px insets, actions stacked full width | UIKit page sheet with a content-sized detent; on iPad the 540 pt form width. The bar centres the title beside close; a footer Cancel that only repeats close is dropped by the kit | As iPhone; clears the side status bar |

The keyboard never covers the focused field or the submit: the shell and the dialog
handle it. Do not add a keyboard offset.

## Copy

- Placeholders: what goes in, or what an empty value means; a word or two. Check at
  320 px.
- Field labels are nouns in sentence case. No colon after a label.
- Errors say what to enter, not which rule failed.

## Must not

- A full sheet (or any large layer) for a short form.
- A local `Flex` of buttons instead of `Dialog.Footer`; two primary buttons.
- A centred dialog for long detail.
- A text field without a placeholder; a placeholder that is a sentence.
- A visible label that repeats the title over the only field.
- A popover with a submit; an inline form under a section of a sheet.
- A second dialog for the same form from another entry point.
- Raw `input`, `select`, `textarea`, `form` controls.
- More than six fields: that is a form of rows in a sheet.

## Acceptance

1. Submit, fail, retry; Escape and close; focus returns to the trigger.
2. Empty each field: its placeholder says what goes in it or what empty means.
3. Open it from each entry point: the same dialog.
4. The created or renamed record shows in the list at once, in the right place, with
   counts and badges updated.
5. Next to the template's dialog at 1280 and 390, both themes, and on the iPhone
   simulator (the detent fits the content; the keyboard does not cover the submit).
6. The largest text size and the longest language: the title fits its line, buttons
   wrap or stack, nothing clips.
