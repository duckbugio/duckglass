/** Browsers read the first form, so this hidden one disables autofill for the dialog. */
export const DialogAutofillGuard = () => (
    <form
        autoComplete="off"
        style={{
            position: 'absolute',
            width: 0,
            height: 0,
            opacity: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
        }}
        aria-hidden="true"
        tabIndex={-1}
    >
        <input
            type="text"
            name="prevent_autofill"
            autoComplete="off"
            tabIndex={-1}
            readOnly
            aria-hidden="true"
        />
    </form>
);
