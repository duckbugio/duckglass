import {createRef} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {SearchField} from './SearchField';
import {AppIcon} from '../../core/AppIcon';
import {Magnifier} from '../../lib/icons';
import {Icon} from '../../core';

const props = {value: 'query', onValueChange: vi.fn(), 'aria-label': 'Search'};

describe('SearchField shortcut', () => {
    it.each([16, 19, 32])('preserves the field icon adapter size %i', (size) => {
        const {container} = render(<Icon data={Magnifier} size={size} />);
        const icon = container.querySelector('svg');
        expect(icon).toHaveAttribute('width', String(size));
        expect(icon).toHaveAttribute('height', String(size));
        expect(icon).toHaveAttribute('viewBox', '0 0 24 24');
    });
    it('owns one search glyph shared by the global icon adapters', () => {
        const onClear = vi.fn();
        const {container} = render(
            <>
                <SearchField {...props} onClear={onClear} clearLabel="Reset search" />
                <AppIcon name="search" data-testid="app-search" />
                <Magnifier data-testid="field-search" />
            </>,
        );
        const icon = container.querySelector('.dg-search-field__icon svg');
        expect(icon).not.toBeNull();
        for (const id of ['app-search', 'field-search']) {
            const other = screen.getByTestId(id);
            expect(other.innerHTML).toBe(icon?.innerHTML);
            for (const attribute of ['width', 'height', 'viewBox', 'stroke-width'])
                expect(other.getAttribute(attribute)).toBe(icon?.getAttribute(attribute));
        }
        fireEvent.click(screen.getByRole('button', {name: 'Reset search'}));
        expect(onClear).toHaveBeenCalledOnce();
    });
    beforeEach(() => {
        vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue({
            length: 1,
            item: () => null,
            [Symbol.iterator]: () => [new DOMRect()].values(),
        });
    });
    afterEach(() => vi.restoreAllMocks());

    it.each([{metaKey: true}, {ctrlKey: true}])(
        'focuses and selects search with %o',
        (modifier) => {
            const ref = createRef<HTMLInputElement>();
            render(<SearchField {...props} findShortcut ref={ref} />);
            const event = new KeyboardEvent('keydown', {
                key: 'а',
                code: 'KeyF',
                ...modifier,
                cancelable: true,
            });
            fireEvent(window, event);
            expect(event.defaultPrevented).toBe(true);
            expect(ref.current).toHaveFocus();
            expect(ref.current?.selectionStart).toBe(0);
            expect(ref.current?.selectionEnd).toBe(5);
        },
    );

    it('does not intercept other combinations or shortcuts behind a modal', () => {
        render(<SearchField {...props} findShortcut />);
        fireEvent.keyDown(window, {key: 'f'});
        fireEvent.keyDown(window, {key: 'f', ctrlKey: true, shiftKey: true});
        expect(screen.getByRole('textbox')).not.toHaveFocus();
        const modal = document.createElement('div');
        modal.setAttribute('aria-modal', 'true');
        document.body.append(modal);
        const event = new KeyboardEvent('keydown', {key: 'f', ctrlKey: true, cancelable: true});
        fireEvent(window, event);
        expect(event.defaultPrevented).toBe(false);
        modal.remove();
    });

    it('does not intercept when disabled, hidden, or unmounted', () => {
        const {rerender, unmount} = render(<SearchField {...props} />);
        const send = () => {
            const event = new KeyboardEvent('keydown', {key: 'f', ctrlKey: true, cancelable: true});
            fireEvent(window, event);
            expect(event.defaultPrevented).toBe(false);
        };
        send();
        rerender(<SearchField {...props} findShortcut disabled />);
        send();
        rerender(<SearchField {...props} findShortcut />);
        vi.mocked(Element.prototype.getClientRects).mockReturnValue({
            length: 0,
            item: () => null,
            [Symbol.iterator]: () => [].values(),
        });
        send();
        unmount();
        send();
    });
});
