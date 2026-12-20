import {useRef, useState} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it} from 'vitest';
import {Select} from './select';
import {FilterPopover} from '../filters/FilterSheet/FilterPopover';
import {LayoutMediaProvider} from '../layout/layoutMediaContext';

function Composer() {
    const anchorRef = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(true);
    const [key, setKey] = useState<string[]>([]);
    return (
        <>
            <button ref={anchorRef} type="button">
                Model
            </button>
            <output aria-label="chosen">{key.join(',')}</output>
            <FilterPopover
                title="Model"
                open={open}
                anchorRef={anchorRef}
                onClose={() => setOpen(false)}
            >
                <Select
                    label="Connection"
                    filterSheet
                    value={key}
                    placeholder="No key"
                    onUpdate={setKey}
                    options={[{value: 'claude', content: 'Claude key'}]}
                />
            </FilterPopover>
        </>
    );
}

// Phones open both as sheets, which never had this problem; the popover layout did.
it('picks a choice from a select inside a popover', async () => {
    render(
        <LayoutMediaProvider isMobileLayout={false}>
            <Composer />
        </LayoutMediaProvider>,
    );
    const user = userEvent.setup();
    // jsdom cannot lay the popup out, so it stays visibility:hidden and nameless.
    await user.click(screen.getByText('No key'));
    await user.click(await screen.findByText('Claude key'));
    expect(screen.getByLabelText('chosen')).toHaveTextContent('claude');
});

it('still closes the popover on a press outside it and its select', async () => {
    render(
        <LayoutMediaProvider isMobileLayout={false}>
            <Composer />
        </LayoutMediaProvider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByText('No key'));
    await screen.findByText('Claude key');
    await user.click(screen.getByLabelText('chosen'));
    expect(screen.queryByText('No key')).not.toBeInTheDocument();
});
