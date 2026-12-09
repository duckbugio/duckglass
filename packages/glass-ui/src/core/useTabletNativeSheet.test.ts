import {act, renderHook} from '@testing-library/react';
import {expect, it, vi} from 'vitest';

const getCapabilities = vi.hoisted(() => vi.fn());
vi.mock('@duckbugio/glass-native', () => ({getCapabilities}));

it('knows the answer before a narrow window becomes wide, so an open sheet is kept', async () => {
    getCapabilities.mockResolvedValue({nativeSheets: true});
    const {useTabletNativeSheet} = await import('./useTabletNativeSheet');
    // A closed foldable: the window is narrow, the shell is the native one.
    const view = renderHook(({candidate}) => useTabletNativeSheet(candidate, true), {
        initialProps: {candidate: false},
    });
    expect(view.result.current).toBeNull();
    await act(async () => undefined);
    expect(getCapabilities).toHaveBeenCalledOnce();
    // Opened: the answer is there at once, never the unknown that unmounts the sheet.
    view.rerender({candidate: true});
    expect(view.result.current).toBe(true);
});
