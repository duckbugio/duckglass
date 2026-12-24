import {cleanup, fireEvent, render} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {RowActionsMenu} from '.';

const native = vi.hoisted(() => ({prepare: vi.fn(() => vi.fn())}));
vi.mock('../../lib/useMediaQuery', () => ({useMediaQuery: () => true}));
vi.mock('../../lib/useNativeSheetSupport', () => ({useNativeSheetSupport: () => true}));
vi.mock('@duckbugio/glass-native', async (original) => ({
    ...(await original<object>()),
    prepareMenuGesture: native.prepare,
}));
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

it('previews the padded table row rather than its nested content', () => {
    const {container} = render(
        <table>
            <tbody>
                <tr>
                    <td>
                        <article data-row-actions>
                            A pull request
                            <RowActionsMenu
                                label="Actions"
                                items={[{text: 'Refresh', action: vi.fn()}]}
                            />
                        </article>
                    </td>
                </tr>
            </tbody>
        </table>,
    );
    const row = container.querySelector('tr');
    const content = container.querySelector('article');
    if (!row || !content) throw new Error('Expected a table row with nested content');
    const bounds = {x: 0, y: 100, width: 402, height: 144};
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect(bounds));
    vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({x: 12, y: 112, width: 378, height: 120}),
    );
    fireEvent.touchStart(content, {touches: [{clientX: 40, clientY: 140}]});
    expect(native.prepare).toHaveBeenCalledWith(
        expect.objectContaining({anchor: bounds}),
        expect.any(Function),
        document,
        row,
    );
});

it('lifts only the pressed part of a wide row, and nothing beside it', () => {
    const {container} = render(
        <div data-row-actions>
            <p className="bubble">
                <span>Words</span>
            </p>
            <RowActionsMenu
                label="Actions"
                previewSelector=".bubble"
                items={[{text: 'Copy', action: vi.fn()}]}
            />
        </div>,
    );
    const row = container.querySelector('[data-row-actions]');
    const bubble = container.querySelector('.bubble');
    const words = container.querySelector('.bubble span');
    if (!row || !bubble || !words) throw new Error('Expected a row with a bubble');
    const bounds = {x: 90, y: 100, width: 300, height: 60};
    vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({x: 0, y: 100, width: 402, height: 60}),
    );
    vi.spyOn(bubble, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect(bounds));
    fireEvent.touchStart(row, {touches: [{clientX: 20, clientY: 130}]});
    expect(native.prepare).not.toHaveBeenCalled();
    fireEvent.touchStart(words, {touches: [{clientX: 200, clientY: 130}]});
    expect(native.prepare).toHaveBeenCalledWith(
        expect.objectContaining({anchor: bounds}),
        expect.any(Function),
        document,
        bubble,
    );
});
