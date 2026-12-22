import {useRef, useState} from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it} from 'vitest';
import {Dialog, Popup} from './overlays';
import {dismissNativeOutsideOverlays} from './useOverlayLayer';

function Example() {
    const [open, setOpen] = useState(false);
    const geometry = useRef<HTMLElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    return (
        <>
            <article ref={geometry}>
                <button ref={trigger} onClick={() => setOpen(true)}>
                    Choose
                </button>
            </article>
            <button onClick={() => setOpen(false)}>Outside action</button>
            <Popup
                open={open}
                anchorRef={geometry}
                focusAnchorRef={trigger}
                focusOnOpen
                restoreFocus
                onClose={() => setOpen(false)}
            >
                <input aria-label="Choice" />
                <button onClick={() => setOpen(false)}>Apply controlled</button>
            </Popup>
        </>
    );
}

it('restores the explicit control after a controlled close with a separate geometry anchor', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', {name: 'Choose'});
    await user.click(trigger);
    await waitFor(() => expect(screen.getByRole('textbox', {name: 'Choice'})).toHaveFocus());
    await user.click(screen.getByRole('button', {name: 'Apply controlled'}));
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await waitFor(() => expect(screen.getByRole('textbox', {name: 'Choice'})).toHaveFocus());
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
});

it('does not steal focus from an outside action', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', {name: 'Choose'}));
    await waitFor(() => expect(screen.getByRole('textbox', {name: 'Choice'})).toHaveFocus());
    const outside = screen.getByRole('button', {name: 'Outside action'});
    await user.click(outside);
    expect(outside).toHaveFocus();
});

it('honors explicit native outside dismissal without returning DOM focus', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', {name: 'Choose'});
    await user.click(trigger);
    await waitFor(() => expect(screen.getByRole('textbox', {name: 'Choice'})).toHaveFocus());
    act(() => dismissNativeOutsideOverlays(null));
    expect(screen.queryByRole('textbox', {name: 'Choice'})).not.toBeInTheDocument();
    expect(trigger).not.toHaveFocus();
});

function NestedPopups({outer, inner}: {outer: boolean; inner: boolean}) {
    const opener = useRef<HTMLButtonElement>(null);
    const childOpener = useRef<HTMLButtonElement>(null);
    return (
        <>
            <button ref={opener}>Outer opener</button>
            <Popup open={outer} anchorRef={opener} focusAnchorRef={opener} focusOnOpen restoreFocus>
                <button ref={childOpener}>Inner opener</button>
            </Popup>
            <Popup
                open={inner}
                anchorRef={opener}
                focusAnchorRef={childOpener}
                focusOnOpen
                restoreFocus
            >
                <input aria-label="Inner choice" />
            </Popup>
        </>
    );
}

async function openNestedPopups() {
    const view = render(<NestedPopups outer={false} inner={false} />);
    const opener = screen.getByRole('button', {name: 'Outer opener'});
    act(() => opener.focus());
    view.rerender(<NestedPopups outer inner={false} />);
    await waitFor(() => expect(screen.getByRole('button', {name: 'Inner opener'})).toHaveFocus());
    view.rerender(<NestedPopups outer inner />);
    const input = screen.getByRole('textbox', {name: 'Inner choice'});
    await waitFor(() => expect(input).toHaveFocus());
    return {...view, opener, input};
}

it('restores the original opener when nested sibling portals close in one commit', async () => {
    const {rerender, opener} = await openNestedPopups();
    rerender(<NestedPopups outer={false} inner={false} />);
    expect(screen.queryByRole('button', {name: 'Inner opener'})).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', {name: 'Inner choice'})).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
});

it('keeps focus in the upper portal when only the lower portal closes', async () => {
    const {rerender, opener, input} = await openNestedPopups();
    await act(async () => rerender(<NestedPopups outer={false} inner />));
    expect(screen.queryByRole('button', {name: 'Inner opener'})).not.toBeInTheDocument();
    expect(input).toBeVisible();
    expect(input).toHaveFocus();
    expect(opener).not.toHaveFocus();
    rerender(<NestedPopups outer={false} inner={false} />);
    expect(opener).toHaveFocus();
});

it('restores the original opener when Escape closes the remaining upper portal', async () => {
    const {rerender, opener, input} = await openNestedPopups();
    await act(async () => rerender(<NestedPopups outer={false} inner />));
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, {key: 'Escape'});
    rerender(<NestedPopups outer={false} inner={false} />);
    expect(opener).toHaveFocus();
});

function PopupWithDialog() {
    const [open, setOpen] = useState(false);
    const [dialog, setDialog] = useState(false);
    const opener = useRef<HTMLButtonElement>(null);
    return (
        <>
            <button ref={opener} onClick={() => setOpen(true)}>
                Opener
            </button>
            <Popup open={open} anchorRef={opener} onClose={() => setOpen(false)}>
                <button onClick={() => setDialog(true)}>Open dialog</button>
                <Dialog open={dialog} onClose={() => setDialog(false)}>
                    <button>Inside the dialog</button>
                </Dialog>
            </Popup>
        </>
    );
}

it('keeps a popup whose row opened a dialog while the dialog is pressed', async () => {
    const user = userEvent.setup();
    render(<PopupWithDialog />);
    await user.click(screen.getByRole('button', {name: 'Opener'}));
    await user.click(await screen.findByRole('button', {name: 'Open dialog'}));
    await user.click(await screen.findByRole('button', {name: 'Inside the dialog'}));
    expect(screen.getByRole('button', {name: 'Inside the dialog'})).toBeInTheDocument();
});
