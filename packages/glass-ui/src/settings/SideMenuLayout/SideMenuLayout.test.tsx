import {Dialog, TextInput} from '../../core';
import {useState} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {SideMenuLayout} from './SideMenuLayout';

const media = vi.hoisted(() => ({mobile: false}));
vi.mock('../../lib/useMediaQuery', () => ({useMediaQuery: () => media.mobile}));
function Form() {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState('');
    return (
        <>
            <button onClick={() => setOpen(true)}>Open form</button>
            <Dialog.Form open={open} title="Form" onOpenChange={setOpen}>
                <TextInput label="Name" value={draft} onUpdate={setDraft} />
            </Dialog.Form>
        </>
    );
}
it('keeps an open form and its draft when the layout crosses its mobile breakpoint', async () => {
    const content = <Form />;
    const {rerender} = render(<SideMenuLayout menu="Menu" content={content} island />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', {name: 'Open form'}));
    await user.type(screen.getByRole('textbox', {name: 'Name'}), 'Preserve this draft');
    media.mobile = true;
    rerender(<SideMenuLayout menu="Menu" content={content} island />);
    expect(screen.getByRole('dialog', {name: 'Form'})).toBeVisible();
    expect(screen.getByRole('textbox', {name: 'Name'})).toHaveValue('Preserve this draft');
    media.mobile = false;
    rerender(<SideMenuLayout menu="Menu" content={content} island />);
    expect(screen.getByRole('textbox', {name: 'Name'})).toHaveValue('Preserve this draft');
});
