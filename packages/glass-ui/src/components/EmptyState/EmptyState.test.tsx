import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {EmptyState} from './EmptyState';
import {EmptyStateIconContext} from './emptyStateIconContext';

describe('EmptyState', () => {
    it('keeps the active section icon instead of a feature search illustration', () => {
        render(
            <EmptyStateIconContext.Provider value={<span data-testid="section-icon" />}>
                <EmptyState title="No matches" illustration={<span data-testid="search-icon" />} />
            </EmptyStateIconContext.Provider>,
        );
        expect(screen.getByTestId('section-icon')).toBeVisible();
        expect(screen.queryByTestId('search-icon')).toBeNull();
    });
    it('keeps the shared state structure while loading and hides premature choices', () => {
        const {container, rerender} = render(
            <EmptyState
                loading
                fill
                title="Choose a server"
                description="Open a saved connection"
                actions={<button>Connect</button>}
            />,
        );
        expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
        expect(container.querySelectorAll('.dg-skeleton')).toHaveLength(2);
        expect(screen.queryByRole('heading', {name: 'Choose a server'})).toBeNull();
        expect(screen.queryByRole('button', {name: 'Connect'})).toBeNull();
        rerender(<EmptyState fill title="Choose a server" description="Open a saved connection" />);
        expect(screen.getByRole('heading', {name: 'Choose a server'})).toBeVisible();
        expect(container.querySelector('.dg-skeleton')).toBeNull();
    });
    it('uses a shared section glyph and keeps the recovery action accessible', () => {
        const {container} = render(
            <EmptyState
                title="Nothing here"
                description="Try another filter"
                actions={<button type="button">Clear</button>}
                size="large"
            />,
        );

        expect(screen.getByRole('heading', {name: 'Nothing here'})).toBeVisible();
        expect(screen.getByText('Try another filter')).toBeVisible();
        expect(screen.getByRole('button', {name: 'Clear'})).toBeVisible();
        expect(container.querySelector('.dg-empty-state__illustration svg')).not.toBeNull();
        expect(container.querySelector('.dg-state-scene')).toBeNull();
    });

    it('keeps a custom illustration when one is provided', () => {
        const {container} = render(
            <EmptyState title="Custom" illustration={<span data-testid="custom-art" />} />,
        );

        expect(screen.getByTestId('custom-art')).toBeVisible();
        expect(container.querySelector('.dg-state-scene')).toBeNull();
    });
});
