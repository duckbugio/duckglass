import {describe, expect, it} from 'vitest';
import type {MouseEvent as ReactMouseEvent} from 'react';

import {shouldHandleSpaLinkNavigation} from './shouldHandleSpaLinkNavigation';

const clickEvent = (overrides: Partial<ReactMouseEvent> = {}): ReactMouseEvent =>
    ({
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        ...overrides,
    }) as ReactMouseEvent;

describe('shouldHandleSpaLinkNavigation', () => {
    it('handles a plain left click as SPA navigation', () => {
        expect(shouldHandleSpaLinkNavigation(clickEvent())).toBe(true);
    });

    it.each([
        ['Cmd (meta)', {metaKey: true}],
        ['Ctrl', {ctrlKey: true}],
        ['Shift', {shiftKey: true}],
        ['Alt', {altKey: true}],
    ])('defers to the browser on a %s+click', (_name, modifiers) => {
        expect(shouldHandleSpaLinkNavigation(clickEvent(modifiers))).toBe(false);
    });

    it('defers to the browser on a non-primary (e.g. middle) button', () => {
        expect(shouldHandleSpaLinkNavigation(clickEvent({button: 1}))).toBe(false);
    });
});
