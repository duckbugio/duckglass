import {StrictMode, useState} from 'react';
import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it} from 'vitest';
import {OverlaySurface} from './overlaySurface';

function Cascade({
    inside,
    replace = false,
    autofocus = false,
}: {
    inside: boolean;
    replace?: boolean;
    autofocus?: boolean;
}) {
    const [outer, setOuter] = useState(false);
    const [inner, setInner] = useState(false);
    const [replacement, setReplacement] = useState(false);
    const nested = (
        <OverlaySurface open={inner} title="Inner" onOpenChange={setInner}>
            <input aria-label="Inner field" autoFocus={autofocus} />
            <button
                onClick={() => {
                    setOuter(false);
                    setInner(false);
                    setReplacement(replace);
                }}
            >
                Close both
            </button>
        </OverlaySurface>
    );
    return (
        <>
            <button onClick={() => setOuter(true)}>Open outer</button>
            {outer && (
                <OverlaySurface title="Outer" onOpenChange={setOuter}>
                    <input aria-label="Outer field" autoFocus={autofocus} />
                    <button onClick={() => setInner(true)}>Open inner</button>
                    {inside && nested}
                </OverlaySurface>
            )}
            {!inside && nested}
            {replacement && (
                <OverlaySurface title="Replacement" onOpenChange={setReplacement}>
                    <input aria-label="Replacement field" />
                </OverlaySurface>
            )}
        </>
    );
}

it('preserves the opener through child autofocus, portal bubbling, StrictMode replay and reopening', async () => {
    const user = userEvent.setup();
    render(
        <StrictMode>
            <Cascade inside autofocus />
        </StrictMode>,
    );
    const opener = screen.getByRole('button', {name: 'Open outer'});
    for (let attempt = 0; attempt < 2; attempt++) {
        await user.click(opener);
        await waitFor(() =>
            expect(screen.getByRole('textbox', {name: 'Outer field'})).toHaveFocus(),
        );
        const nested = screen.getByRole('button', {name: 'Open inner'});
        await user.click(nested);
        await waitFor(() =>
            expect(screen.getByRole('textbox', {name: 'Inner field'})).toHaveFocus(),
        );
        await user.keyboard('{Escape}');
        expect(nested).toHaveFocus();
        await user.click(nested);
        await user.click(screen.getByRole('button', {name: 'Close both'}));
        expect(opener).toHaveFocus();
    }
});

for (const inside of [false, true]) {
    it(`restores the original opener when two modal portals close together (inside=${inside})`, async () => {
        const user = userEvent.setup();
        render(<Cascade inside={inside} />);
        const opener = screen.getByRole('button', {name: 'Open outer'});
        await user.click(opener);
        await user.click(screen.getByRole('button', {name: 'Open inner'}));
        await waitFor(() =>
            expect(screen.getByRole('textbox', {name: 'Inner field'})).toHaveFocus(),
        );
        await user.click(screen.getByRole('button', {name: 'Close both'}));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(opener).toHaveFocus();
        expect(document.body.style.overflow).toBe('');
    });
}

it('keeps focus in a replacement modal instead of restoring a removed ancestor opener', async () => {
    const user = userEvent.setup();
    render(<Cascade inside replace />);
    await user.click(screen.getByRole('button', {name: 'Open outer'}));
    await user.click(screen.getByRole('button', {name: 'Open inner'}));
    await waitFor(() => expect(screen.getByRole('textbox', {name: 'Inner field'})).toHaveFocus());
    await user.click(screen.getByRole('button', {name: 'Close both'}));
    await waitFor(() =>
        expect(screen.getByRole('textbox', {name: 'Replacement field'})).toHaveFocus(),
    );
    expect(screen.queryByRole('dialog', {name: 'Outer'})).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    await user.keyboard('{Escape}');
    expect(document.body.style.overflow).toBe('');
});
