import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {LayoutMediaProvider} from '../../layout/layoutMediaContext';
import {Table} from '../../core';
import TableSelection from './TableSelection';

const columns = [{id: 'title', name: 'Title'}];
const rows = [{id: 'one', title: 'First event'}];
const pull = (target: HTMLElement) => {
    fireEvent.touchStart(target, {touches: [{clientX: 20, clientY: 20}]});
    fireEvent.touchMove(target, {touches: [{clientX: 20, clientY: 120}]});
    fireEvent.touchEnd(target);
};

describe.each(['plain', 'records'] as const)('%s table refresh', (kind) => {
    const fixture = (onRefresh: () => Promise<unknown>, data = rows) => (
        <LayoutMediaProvider isMobileLayout>
            <div data-testid="viewport" style={{overflowY: 'auto'}}>
                {kind === 'plain' ? (
                    <Table
                        data={data}
                        columns={columns}
                        emptyMessage="No events"
                        onRefresh={onRefresh}
                    />
                ) : (
                    <TableSelection
                        variant="records"
                        data={data}
                        columns={columns}
                        emptyMessage="No events"
                        onRefresh={onRefresh}
                    />
                )}
            </div>
        </LayoutMediaProvider>
    );

    it('keeps the refresh outside table semantics when the last row disappears', async () => {
        let settle!: () => void;
        const refresh = vi.fn(
            () =>
                new Promise<void>((resolve) => {
                    settle = resolve;
                }),
        );
        const {container, rerender} = render(fixture(refresh));
        pull(screen.getByText('First event'));
        expect(refresh).toHaveBeenCalledOnce();
        const indicator = container.querySelector('.dg-pull-to-refresh__indicator');
        expect(indicator).toBeInTheDocument();
        expect(indicator?.closest('table')).toBeNull();

        rerender(fixture(refresh, []));
        expect(screen.getByText('No events')).toBeVisible();
        expect(container.querySelector('.dg-pull-to-refresh__indicator')).toBe(indicator);
        await act(async () => settle());
        const spinner = indicator?.querySelector('[data-pull-refresh-cycle]');
        if (!spinner) throw new Error('Refresh spinner is missing');
        fireEvent(
            spinner,
            Object.assign(new Event('webkitAnimationIteration', {bubbles: true}), {
                animationName: 'dg-pull-to-refresh-spin',
            }),
        );
        await waitFor(() =>
            expect(container.querySelector('.dg-pull-to-refresh__indicator')).toBeNull(),
        );
    });

    it('does not refresh when its outer viewport is scrolled', () => {
        const refresh = vi.fn().mockResolvedValue(undefined);
        render(fixture(refresh));
        screen.getByTestId('viewport').scrollTop = 30;
        pull(screen.getByText('First event'));
        expect(refresh).not.toHaveBeenCalled();
    });
});
