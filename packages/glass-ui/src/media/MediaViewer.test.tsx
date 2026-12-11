import {useState} from 'react';
import {configure, fireEvent, render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it, vi} from 'vitest';
import {t} from '../intl';
import {MediaViewer, type MediaViewerItem} from './MediaViewer';

const items: MediaViewerItem[] = [
    {key: 'a', name: 'first.png', kind: 'image', src: 'blob:a'},
    {key: 'b', name: 'second.png', kind: 'image', src: 'blob:b'},
    {key: 'c', name: 'clip.mp4', kind: 'video', src: 'blob:c'},
];

function Harness({onClose = vi.fn(), start = 0}: {onClose?: () => void; start?: number}) {
    const [index, setIndex] = useState(start);
    return <MediaViewer items={items} index={index} onIndexChange={setIndex} onClose={onClose} />;
}

// The viewer opens and closes with its motion: a busy runner needs more than a second.
configure({asyncUtilTimeout: 3000});

describe('MediaViewer', () => {
    it('pages through the list by buttons, keys and thumbnails, with its position', async () => {
        render(<Harness />);
        expect(screen.getByRole('img', {name: 'first.png'})).toHaveAttribute('src', 'blob:a');
        expect(screen.getByText('1 / 3')).toBeVisible();
        expect(screen.getByRole('button', {name: t('mediaViewer.previous')})).toBeDisabled();

        await userEvent.click(screen.getByRole('button', {name: t('mediaViewer.next')}));
        await waitFor(() => expect(screen.getByRole('img', {name: 'second.png'})).toBeVisible());
        expect(screen.getByText('2 / 3')).toBeVisible();

        await userEvent.keyboard('{ArrowRight}');
        expect(document.querySelector('video')).toHaveAttribute('src', 'blob:c');
        expect(screen.getByRole('button', {name: t('mediaViewer.next')})).toBeDisabled();
        await userEvent.keyboard('{ArrowRight}');
        expect(screen.getByText('3 / 3')).toBeVisible();

        await userEvent.click(
            screen.getByRole('button', {name: t('mediaViewer.position', {index: 1, count: 3})}),
        );
        await waitFor(() => expect(screen.getByRole('img', {name: 'first.png'})).toBeVisible());
    });

    it('turns the page while it is still opening, and ends open', async () => {
        render(<Harness start={1} />);
        const backdrop = document.querySelector('.dg-media-viewer__backdrop') as HTMLElement;
        // Mid-flight: the backdrop is fading in.
        await waitFor(() => expect(Number(backdrop.style.opacity)).toBeGreaterThan(0), {
            interval: 5,
        });
        expect(Number(backdrop.style.opacity)).toBeLessThan(1);
        await userEvent.keyboard('{ArrowLeft}');
        await waitFor(() => expect(screen.getByRole('img', {name: 'first.png'})).toBeVisible());
        expect(backdrop.style.opacity).toBe('1');
    });

    it('finishes closing when its index changes meanwhile', async () => {
        const onClose = vi.fn();
        const {rerender} = render(
            <MediaViewer items={items} index={1} onIndexChange={vi.fn()} onClose={onClose} />,
        );
        const backdrop = document.querySelector('.dg-media-viewer__backdrop') as HTMLElement;
        await waitFor(() => expect(backdrop.style.opacity).toBe('1'));
        await userEvent.keyboard('{Escape}');
        rerender(<MediaViewer items={items} index={0} onIndexChange={vi.fn()} onClose={onClose} />);
        await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it('zooms by its buttons and keys and starts the next image fitted', async () => {
        render(<Harness />);
        const frame = () => document.querySelector('.dg-media-viewer__frame');
        const zoomOut = screen.getByRole('button', {name: t('mediaViewer.zoomOut')});
        expect(zoomOut).toBeDisabled();
        await userEvent.click(screen.getByRole('button', {name: t('mediaViewer.zoomIn')}));
        await waitFor(() => expect(frame()).toHaveAttribute('data-zoomed'));
        expect(zoomOut).toBeEnabled();
        await userEvent.keyboard('0');
        await waitFor(() => expect(frame()).not.toHaveAttribute('data-zoomed'));
        await userEvent.keyboard('+');
        await waitFor(() => expect(frame()).toHaveAttribute('data-zoomed'));
        await userEvent.keyboard('{ArrowRight}');
        await waitFor(() => expect(screen.getByText('2 / 3')).toBeVisible());
        await waitFor(() => expect(frame()).not.toHaveAttribute('data-zoomed'));
    });

    it('closes on Escape and by its button, after its motion', async () => {
        const onClose = vi.fn();
        const {unmount} = render(<Harness onClose={onClose} />);
        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
        unmount();
        render(<Harness onClose={onClose} />);
        await userEvent.click(screen.getByRole('button', {name: t('common.close')}));
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    });

    it('hides the thumbnail it opened from while it shows it, and gives it back', async () => {
        const thumbnail = document.createElement('img');
        document.body.append(thumbnail);
        const onClose = vi.fn();
        render(
            <MediaViewer
                items={[
                    {
                        key: 'a',
                        name: 'first.png',
                        kind: 'image',
                        src: 'blob:a',
                        origin: () => thumbnail,
                    },
                ]}
                index={0}
                onIndexChange={vi.fn()}
                onClose={onClose}
            />,
        );
        await waitFor(() => expect(thumbnail.style.visibility).toBe('hidden'));
        await userEvent.keyboard('{Escape}');
        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(thumbnail.style.visibility).toBe('');
        thumbnail.remove();
    });

    it('shows and hides its chrome by a tap', async () => {
        render(<Harness />);
        const frame = document.querySelector('.dg-media-viewer__frame') as HTMLElement;
        const backdrop = document.querySelector('.dg-media-viewer__backdrop') as HTMLElement;
        await waitFor(() => expect(backdrop.style.opacity).toBe('1'), {timeout: 3000});
        const pager = document.querySelector('.dg-media-viewer__pager') as HTMLElement;
        const touch = {pointerId: 1, pointerType: 'touch', clientX: 20, clientY: 20, button: 0};
        fireEvent.pointerDown(pager, touch);
        fireEvent.pointerUp(pager, touch);
        await waitFor(() => expect(frame).toHaveAttribute('data-chrome', 'hidden'));
        fireEvent.pointerDown(pager, touch);
        fireEvent.pointerUp(pager, touch);
        await waitFor(() => expect(frame).not.toHaveAttribute('data-chrome'));
    });

    it('shows a file it cannot show as a card with its download', async () => {
        const download = vi.fn();
        render(
            <MediaViewer
                items={[
                    {
                        key: 'x',
                        name: 'broken.png',
                        kind: 'image',
                        failed: true,
                        onDownload: download,
                    },
                ]}
                index={0}
                onIndexChange={vi.fn()}
                onClose={vi.fn()}
            />,
        );
        await waitFor(() => expect(screen.getByText(t('mediaViewer.unavailable'))).toBeVisible());
        expect(screen.queryByText('1 / 1')).not.toBeInTheDocument();
        const buttons = screen.getAllByRole('button', {name: t('mediaViewer.download')});
        // The bar's and the card's.
        expect(buttons).toHaveLength(2);
        for (const button of buttons) await userEvent.click(button);
        expect(download).toHaveBeenCalledTimes(2);
    });
});
