import {useRef, useState} from 'react';
import {act, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {Popup} from './overlays';
import {OverlaySurface} from './overlaySurface';
import {Toaster, ToasterComponent, ToasterProvider} from './toaster';
import {blocksNativeControl, getOverlayDepth, obscuresNativeControl} from './useOverlayLayer';

function Example({toaster}: {toaster: Toaster}) {
    const [open, setOpen] = useState(false);
    const [nested, setNested] = useState(false);
    const [popup, setPopup] = useState(false);
    const anchor = useRef<HTMLButtonElement>(null);
    return (
        <ToasterProvider toaster={toaster}>
            <button onClick={() => setOpen(true)}>Open dialog</button>
            <OverlaySurface open={open} title="Run details" onOpenChange={setOpen}>
                <button onClick={() => setNested(true)}>Open nested</button>
                <button ref={anchor} onClick={() => setPopup(true)}>
                    Open popup
                </button>
                <Popup open={popup} anchorRef={anchor} onClose={() => setPopup(false)}>
                    <button>Popup action</button>
                </Popup>
                <OverlaySurface open={nested} title="Confirmation" onOpenChange={setNested}>
                    <button>Confirm action</button>
                </OverlaySurface>
            </OverlaySurface>
            <ToasterComponent />
        </ToasterProvider>
    );
}

const notify = (toaster: Toaster, name = 'queued') => {
    act(() => toaster.add({name, title: 'Restart queued', autoHiding: 0}));
    return screen.getByRole('article');
};

for (const beforeDialog of [false, true]) {
    it(`dismisses a notification without closing nested dialogs (beforeDialog=${beforeDialog})`, async () => {
        const user = userEvent.setup();
        const toaster = new Toaster();
        render(<Example toaster={toaster} />);
        if (beforeDialog) notify(toaster);
        await user.click(screen.getByRole('button', {name: 'Open dialog'}));
        await user.click(screen.getByRole('button', {name: 'Open nested'}));
        await waitFor(() =>
            expect(screen.getByRole('button', {name: 'Confirm action'})).toHaveFocus(),
        );
        if (!beforeDialog) notify(toaster);
        const toast = screen.getByRole('article');
        expect(toast.parentElement?.inert).not.toBe(true);
        expect(screen.getByRole('button', {name: 'Open dialog'}).parentElement?.inert).toBe(true);
        expect(getOverlayDepth()).toBe(2);
        const close = within(toast).getByRole('button');
        close.focus();
        expect(close).toHaveFocus();
        await user.keyboard('{Enter}');
        expect(toast).not.toBeInTheDocument();
        expect(screen.getByRole('dialog', {name: 'Confirmation'})).toBeVisible();
        expect(screen.getByRole('dialog', {name: 'Run details'})).toBeVisible();
        expect(screen.getByRole('button', {name: 'Confirm action'})).toHaveFocus();
        expect(getOverlayDepth()).toBe(2);
    });
}

it('keeps an underlying popup open and restores focus when its notification is dismissed', async () => {
    const user = userEvent.setup();
    const toaster = new Toaster();
    render(<Example toaster={toaster} />);
    await user.click(screen.getByRole('button', {name: 'Open dialog'}));
    await user.click(screen.getByRole('button', {name: 'Open popup'}));
    const opener = screen.getByRole('button', {name: 'Open popup'});
    opener.focus();
    const toast = notify(toaster);
    await user.click(within(toast).getByRole('button'));
    expect(screen.getByRole('button', {name: 'Popup action'})).toBeVisible();
    expect(screen.getByRole('dialog', {name: 'Run details'})).toBeVisible();
    expect(opener).toHaveFocus();
});

it('occludes native controls under notifications that predate a modal without blocking navigation elsewhere', async () => {
    const user = userEvent.setup();
    const toaster = new Toaster();
    render(<Example toaster={toaster} />);
    const toast = notify(toaster);
    expect(getOverlayDepth()).toBe(0);
    expect(document.body.style.overflow).toBe('');
    await user.click(screen.getByRole('button', {name: 'Open dialog'}));
    const covered = screen.getByRole('button', {name: 'Open nested'});
    vi.spyOn(toast, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 200, 80));
    vi.spyOn(covered, 'getBoundingClientRect').mockReturnValue(new DOMRect(120, 20, 40, 40));
    expect(blocksNativeControl(covered, false)).toBe(true);
    expect(obscuresNativeControl(covered, false)).toBe(true);
    act(() => toaster.remove('queued'));
    expect(blocksNativeControl(covered, false)).toBe(false);
    expect(obscuresNativeControl(covered, false)).toBe(false);
});
