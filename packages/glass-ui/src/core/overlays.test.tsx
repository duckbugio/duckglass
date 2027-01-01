import {useContext, useRef, useState} from 'react';
import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it} from 'vitest';
import {Dialog, Popup} from './overlays';
import {OverlaySurface} from './overlaySurface';
import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
} from '../native/nativeSemanticSurface';

function Example({project = false}: {project?: boolean}) {
    const [open, setOpen] = useState(false);
    const [popup, setPopup] = useState(false);
    const [nested, setNested] = useState(false);
    const [second, setSecond] = useState('');
    const anchor = useRef<HTMLButtonElement>(null);
    const controls = (
        <>
            <input aria-label="First" />
            <textarea
                aria-label="Second"
                value={second}
                onChange={(event) => setSecond(event.currentTarget.value)}
            />
            <button ref={anchor} onClick={() => setPopup(true)}>
                Picker
            </button>
            <Popup
                open={popup}
                anchorRef={anchor}
                onClose={() => {
                    setPopup(false);
                    anchor.current?.focus();
                }}
            >
                <input aria-label="Search picker" />
            </Popup>
            <button onClick={() => setNested(true)}>Nested</button>
            <OverlaySurface open={nested} title="Nested dialog" onOpenChange={setNested}>
                <input aria-label="Nested field" />
            </OverlaySurface>
            <button onClick={() => setOpen(false)}>Done</button>
        </>
    );
    return (
        <>
            <button onClick={() => setOpen(true)}>Open</button>
            <button>Background</button>
            {project ? (
                <Dialog open={open} title="Form" size="m" onClose={() => setOpen(false)}>
                    <Dialog.Header caption="Form" />
                    <Dialog.Body>{controls}</Dialog.Body>
                </Dialog>
            ) : (
                <OverlaySurface open={open} title="Form" onOpenChange={(next) => setOpen(next)}>
                    {controls}
                </OverlaySurface>
            )}
        </>
    );
}
for (const project of [false, true]) {
    it(`retains focus during typing and restores it through nested portals (${project ? 'Dialog' : 'Modal'})`, async () => {
        const user = userEvent.setup();
        render(<Example project={project} />);
        const open = screen.getByRole('button', {name: 'Open'});
        await user.click(open);
        await waitFor(() => expect(screen.getByRole('textbox', {name: 'First'})).toHaveFocus());
        expect(document.body.style.overflow).toBe('hidden');
        const second = screen.getByRole('textbox', {name: 'Second'});
        await user.type(second, 'Several characters');
        expect(second).toHaveValue('Several characters');
        expect(second).toHaveFocus();
        await user.click(screen.getByRole('button', {name: 'Picker'}));
        await user.click(screen.getByRole('textbox', {name: 'Search picker'}));
        await user.keyboard('Search{Escape}');
        expect(screen.queryByRole('textbox', {name: 'Search picker'})).not.toBeInTheDocument();
        expect(screen.getByRole('dialog', {name: 'Form'})).toBeVisible();
        const nested = screen.getByRole('button', {name: 'Nested'});
        await user.click(nested);
        await waitFor(() =>
            expect(screen.getByRole('textbox', {name: 'Nested field'})).toHaveFocus(),
        );
        await user.keyboard('{Escape}');
        expect(nested).toHaveFocus();
        const done = screen.getByRole('button', {name: 'Done'});
        done.focus();
        await user.tab();
        expect(screen.getByRole('dialog', {name: 'Form'})).toContainElement(
            document.activeElement as HTMLElement,
        );
        await user.keyboard('{Escape}');
        expect(open).toHaveFocus();
        expect(document.body.style.overflow).toBe('');
    });
}
it('names a Dialog from its Header caption', () => {
    render(
        <Dialog open onClose={() => undefined}>
            <Dialog.Header caption="Delete item" />
            <Dialog.Body>Details</Dialog.Body>
        </Dialog>,
    );
    expect(screen.getByRole('dialog', {name: 'Delete item'})).toBeVisible();
});

it('opens the body with its cover', () => {
    render(
        <Dialog open onClose={() => undefined}>
            <Dialog.Header caption="Account" />
            <Dialog.Body cover={<img alt="Picture" />}>Details</Dialog.Body>
        </Dialog>,
    );
    const cover = screen.getByRole('img', {name: 'Picture'}).parentElement;
    expect(cover).toHaveClass('dg-dialog__cover');
    expect(cover?.parentElement?.firstElementChild).toBe(cover);
});

it('leaves the native group of the header button that opened it', () => {
    const Probe = () => (useContext(NativeSemanticSurfaceContext) ? 'header' : 'own');
    render(
        <NativeSemanticSurfaceContext value={createNativeSemanticSurface('header')}>
            <Dialog open title="Guide" onClose={() => undefined}>
                <Probe />
            </Dialog>
        </NativeSemanticSurfaceContext>,
    );
    expect(screen.getByRole('dialog')).toHaveTextContent('own');
});
