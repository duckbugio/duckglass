import {useState} from 'react';
import {render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {OverlaySurface} from '../../core/overlaySurface';
import {HelpButton} from './HelpButton';

const HelpWithNestedDialog = () => {
    const [open, setOpen] = useState(false);
    return (
        <HelpButton title="Guide">
            <button onClick={() => setOpen(true)}>Nested options</button>
            <OverlaySurface open={open} onOpenChange={setOpen} title="Nested options">
                <button>First option</button>
                <button>Last option</button>
            </OverlaySurface>
        </HelpButton>
    );
};
it('leaves Tab and Escape with the top portal, then restores both opener levels', async () => {
    const user = userEvent.setup();
    render(<HelpWithNestedDialog />);
    const trigger = screen.getByRole('button', {name: 'Guide'});
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    try {
        await user.click(trigger);
        const parent = screen.getByRole('dialog', {name: 'Guide'});
        await user.click(within(parent).getByRole('button', {name: 'Nested options'}));
        const nested = screen.getByRole('dialog', {name: 'Nested options'});
        const first = within(nested).getByRole('button', {name: 'First option'});
        const last = within(nested).getByRole('button', {name: 'Last option'});
        await waitFor(() => expect(first).toHaveFocus());
        await user.tab({shift: true});
        expect(last).toHaveFocus();
        await user.tab();
        expect(first).toHaveFocus();
        await user.keyboard('{Escape}');
        await waitFor(() =>
            expect(within(parent).getByRole('button', {name: 'Nested options'})).toHaveFocus(),
        );
        focus.mockClear();
        await user.keyboard('{Escape}');
        await waitFor(() => expect(trigger).toHaveFocus());
        expect(focus).toHaveBeenCalledWith({preventScroll: true});
        expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
        focus.mockRestore();
    }
});
