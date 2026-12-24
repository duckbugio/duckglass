import {render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {ReactNode} from 'react';
import {ScrollArea} from '../../page/ScrollArea';

/** The header is 90px tall; anything marked `data-top` starts that far below it. */
function layout() {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect(
        this: Element,
    ) {
        const below = Number(this.closest('[data-top]')?.getAttribute('data-top') ?? 0);
        const inBody = Boolean(this.closest('.dg-detail-sheet__body'));
        return {top: (inBody ? 90 : 0) + below} as DOMRect;
    });
}

const sheet = (children: ReactNode, scroll = false) => {
    const {container} = render(
        <div className="dg-modal--native-sheet">
            <div className="dg-dialog">
                <div className="dg-detail-sheet__body" data-scroll={scroll}>
                    {children}
                </div>
            </div>
        </div>,
    );
    const body = container.querySelector<HTMLElement>('.dg-detail-sheet__body');
    if (!body) throw new Error('no sheet body');
    return body;
};

describe('a scroll area in a native sheet', () => {
    afterEach(() => vi.restoreAllMocks());

    it('runs under the header by itself when it is first in the sheet', () => {
        layout();
        const body = sheet(<ScrollArea>rows</ScrollArea>);
        expect(body).toHaveAttribute('data-sheet-under-header');
        expect(body.style.getPropertyValue('--dg-sheet-overlap')).toBe('90px');
    });

    it('keeps its own edge below a banner, and in a layer that scrolls itself', () => {
        layout();
        const below = sheet(
            <div data-top="40">
                <ScrollArea>rows</ScrollArea>
            </div>,
        );
        expect(below).not.toHaveAttribute('data-sheet-under-header');
        expect(sheet(<ScrollArea>rows</ScrollArea>, true)).not.toHaveAttribute(
            'data-sheet-under-header',
        );
    });
});
