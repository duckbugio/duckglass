import {Dialog} from '@duckbugio/glass-ui';
import {useState} from 'react';
import {createPortal} from 'react-dom';
import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it} from 'vitest';
import {useRouteContentHost} from './useRouteContentHost';

function Form() {
    const [value, setValue] = useState('');
    const [open, setOpen] = useState(false);
    return (
        <>
            <input
                aria-label="Inline field"
                value={value}
                onChange={(event) => setValue(event.currentTarget.value)}
            />
            <button onClick={() => setOpen(true)}>Open modal</button>
            <Dialog.Form open={open} title="Draft" onOpenChange={setOpen}>
                <input aria-label="Modal field" />
            </Dialog.Form>
        </>
    );
}
function Example({mobile}: {mobile: boolean}) {
    const {host, slot} = useRouteContentHost();
    return (
        <>
            {mobile ? <section>{slot}</section> : <main>{slot}</main>}
            {createPortal(<Form />, host)}
        </>
    );
}
it('keeps the same route fields, values, focus and selection while chrome is replaced', async () => {
    const {rerender} = render(<Example mobile={false} />);
    const user = userEvent.setup();
    const inline = screen.getByRole<HTMLInputElement>('textbox', {name: 'Inline field'});
    await user.type(inline, 'Keep my draft');
    inline.setSelectionRange(2, 6);
    rerender(<Example mobile />);
    expect(screen.getByRole('textbox', {name: 'Inline field'})).toBe(inline);
    expect(inline).toHaveValue('Keep my draft');
    expect(inline).toHaveFocus();
    expect([inline.selectionStart, inline.selectionEnd]).toEqual([2, 6]);
    await user.click(screen.getByRole('button', {name: 'Open modal'}));
    const modal = screen.getByRole('textbox', {name: 'Modal field'});
    await user.type(modal, 'Secret draft');
    rerender(<Example mobile={false} />);
    expect(screen.getByRole('textbox', {name: 'Modal field'})).toBe(modal);
    expect(modal).toHaveValue('Secret draft');
    expect(modal).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(modal, {key: 'Escape'});
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
