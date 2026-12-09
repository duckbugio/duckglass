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
