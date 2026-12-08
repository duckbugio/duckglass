import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {Tooltip} from './overlays';

describe('Tooltip', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('does not keep the tooltip open for pointer-created focus', () => {
        const nativeMatches = Element.prototype.matches;
        vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
            this: Element,
            selector,
        ) {
            if (selector === ':focus-visible') return false;
            return nativeMatches.call(this, selector);
        });

        render(
            <Tooltip content="Rename">
                <button type="button">Action</button>
            </Tooltip>,
        );

        const action = screen.getByRole('button', {name: 'Action'});

        fireEvent.focus(action);

        expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    });

    it('opens the tooltip for keyboard-visible focus and closes it on blur', () => {
        const nativeMatches = Element.prototype.matches;
        vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
            this: Element,
            selector,
        ) {
            if (selector === ':focus-visible') return true;
            return nativeMatches.call(this, selector);
        });

        render(
            <Tooltip content="Rename">
                <button type="button">Action</button>
            </Tooltip>,
        );

        const action = screen.getByRole('button', {name: 'Action'});

        fireEvent.focus(action);
        const tooltip = screen.getByRole('tooltip');
        expect(tooltip).toHaveAttribute('aria-hidden', 'false');
        expect(tooltip).toHaveClass('dg-tooltip--open');

        fireEvent.blur(action);
        expect(screen.queryByRole('tooltip', {hidden: true})).toBeNull();
    });
});
