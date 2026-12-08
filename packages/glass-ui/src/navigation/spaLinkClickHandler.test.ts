import {describe, expect, it, vi} from 'vitest';
import type {MouseEvent as ReactMouseEvent} from 'react';

import {spaLinkClickHandler} from './spaLinkClickHandler';

const clickEvent = (overrides: Partial<ReactMouseEvent> = {}): ReactMouseEvent =>
    ({
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        preventDefault: () => {},
        ...overrides,
    }) as ReactMouseEvent;

describe('spaLinkClickHandler', () => {
    it('navigates in place on a plain click', () => {
        const preventDefault = vi.fn();
        const onNavigate = vi.fn();

        spaLinkClickHandler(onNavigate)(clickEvent({preventDefault}));

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(onNavigate).toHaveBeenCalledOnce();
    });

    it('leaves a Cmd+click to the browser so it opens a new tab', () => {
        const preventDefault = vi.fn();
        const onNavigate = vi.fn();

        spaLinkClickHandler(onNavigate)(clickEvent({metaKey: true, preventDefault}));

        expect(preventDefault).not.toHaveBeenCalled();
        expect(onNavigate).not.toHaveBeenCalled();
    });
});
