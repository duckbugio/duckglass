import {act, renderHook} from '@testing-library/react';
import {afterEach, expect, it} from 'vitest';

import {SIDEBAR_WIDTH_STORAGE_KEY, useSidebarWidth} from '../src/chrome/sidebarState';

afterEach(() => window.localStorage.removeItem(SIDEBAR_WIDTH_STORAGE_KEY));

it('restores the final width after closing immediately after a resize', () => {
    window.localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, '288');
    const sidebar = renderHook(({resizing}) => useSidebarWidth(resizing), {
        initialProps: {resizing: true},
    });
    act(() => sidebar.result.current[1](320));
    expect(window.localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe('288');

    sidebar.rerender({resizing: false});
    sidebar.unmount();

    const reopened = renderHook(() => useSidebarWidth(false));
    expect(reopened.result.current[0]).toBe(320);
});
