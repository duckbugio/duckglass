import {act, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Drawer} from './overlays';

describe('Drawer', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('uses a bottom-layer surface and keeps it mounted for the exit transition', () => {
        vi.useFakeTimers();
        const onOpenChange = vi.fn();
        const {rerender} = render(
            <Drawer open onOpenChange={onOpenChange} placement="right" size={560}>
                Drawer content
            </Drawer>,
        );

        const dialog = screen.getByRole('dialog');
        const backdrop = dialog.parentElement;
        expect(dialog).toHaveClass('dg-drawer-surface');
        expect(backdrop).toHaveClass('dg-drawer-backdrop--right');
        act(() => vi.advanceTimersByTime(40));
        expect(backdrop).toHaveClass('dg-drawer-backdrop--open');
        expect(document.activeElement).toBe(dialog.querySelector('.dg-drawer'));
        expect(backdrop?.style.getPropertyValue('--dg-drawer-size')).toBe('560px');

        rerender(
            <Drawer open={false} onOpenChange={onOpenChange} placement="right" size={560}>
                Drawer content
            </Drawer>,
        );
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(backdrop).not.toHaveClass('dg-drawer-backdrop--open');

        act(() => vi.advanceTimersByTime(420));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('marks an entity that stands beside its list as a panel', () => {
        render(
            <Drawer open onOpenChange={() => undefined} variant="panel" size={560} title="Task">
                Task
            </Drawer>,
        );
        expect(screen.getByRole('dialog').parentElement).toHaveClass('dg-drawer-backdrop--panel');
    });

    it('removes a zero-duration drawer in the closing commit', () => {
        vi.useFakeTimers();
        const {rerender} = render(
            <Drawer open exitDuration={0} onOpenChange={() => undefined}>
                Menu
            </Drawer>,
        );
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        rerender(
            <Drawer open={false} exitDuration={0} onOpenChange={() => undefined}>
                Menu
            </Drawer>,
        );
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('shows a drawer being dragged in without making the page inert until it is modal', () => {
        const page = document.createElement('main');
        document.body.append(page);
        const drawer = (modal: boolean) => (
            <Drawer open modal={modal} onOpenChange={vi.fn()} placement="left">
                Menu
            </Drawer>
        );
        const {rerender, unmount} = render(drawer(false));
        expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-modal');
        // No page-wide change lands while a finger still moves it.
        expect(page.inert).toBeFalsy();
        expect(document.body.style.overflow).toBe('');
        rerender(drawer(true));
        expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
        expect(page.inert).toBe(true);
        expect(document.body.style.overflow).toBe('hidden');
        unmount();
        expect(page.inert).toBeFalsy();
        expect(document.body.style.overflow).toBe('');
        page.remove();
    });

    it('cancels a pending entrance and preserves the surface when reopened during exit', () => {
        vi.useFakeTimers();
        const view = (open: boolean) => (
            <Drawer open={open} onOpenChange={() => undefined}>
                Draft
            </Drawer>
        );
        const {rerender} = render(view(true));
        const dialog = screen.getByRole('dialog');
        act(() => vi.advanceTimersByTime(16));
        expect(dialog.parentElement).not.toHaveClass('dg-drawer-backdrop--open');
        rerender(view(false));
        act(() => vi.advanceTimersByTime(40));
        expect(dialog.parentElement).not.toHaveClass('dg-drawer-backdrop--open');
        rerender(view(true));
        act(() => vi.advanceTimersByTime(440));
        expect(screen.getByRole('dialog')).toBe(dialog);
        expect(dialog.parentElement).toHaveClass('dg-drawer-backdrop--open');
    });

    it('uses the configured exit duration and cancels its timer when reopened', () => {
        vi.useFakeTimers();
        const view = (open: boolean) => (
            <Drawer open={open} exitDuration={240} onOpenChange={() => undefined}>
                Menu
            </Drawer>
        );
        const {rerender} = render(view(true));
        const dialog = screen.getByRole('dialog');
        act(() => vi.advanceTimersByTime(40));
        rerender(view(false));
        act(() => vi.advanceTimersByTime(239));
        expect(screen.getByRole('dialog')).toBe(dialog);
        rerender(view(true));
        act(() => vi.advanceTimersByTime(500));
        expect(screen.getByRole('dialog')).toBe(dialog);
        expect(dialog.parentElement).toHaveClass('dg-drawer-backdrop--open');
        rerender(view(false));
        act(() => vi.advanceTimersByTime(239));
        expect(screen.getByRole('dialog')).toBe(dialog);
        act(() => vi.advanceTimersByTime(1));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('can leave the page behind the drawer fully visible', () => {
        render(
            <Drawer open onOpenChange={() => undefined} backdrop="clear">
                Drawer content
            </Drawer>,
        );

        expect(screen.getByRole('dialog').parentElement).toHaveClass('dg-drawer-backdrop--clear');
    });
});
