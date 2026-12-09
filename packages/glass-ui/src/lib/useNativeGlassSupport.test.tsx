import {act, renderHook, waitFor} from '@testing-library/react';
import {beforeEach, expect, it, vi} from 'vitest';
import {getCapabilities} from '@duckbugio/glass-native';
import {useNativeGlassSupport} from './useNativeGlassSupport';

vi.mock('@duckbugio/glass-native', () => ({getCapabilities: vi.fn()}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => true}));

beforeEach(() => vi.resetAllMocks());

it('only requests native support while the consumer can use it', async () => {
    vi.mocked(getCapabilities).mockResolvedValue({
        available: true,
        liquidGlass: true,
        engine: 'liquid-glass',
        platform: 'ios',
    });
    const {result, rerender} = renderHook(({enabled}) => useNativeGlassSupport(enabled), {
        initialProps: {enabled: false},
    });
    expect(result.current).toBe(false);
    expect(getCapabilities).not.toHaveBeenCalled();
    rerender({enabled: true});
    await waitFor(() => expect(result.current).toBe(true));
    expect(getCapabilities).toHaveBeenCalledOnce();
    rerender({enabled: false});
    expect(result.current).toBe(false);
    expect(getCapabilities).toHaveBeenCalledOnce();
});

it('ignores a pending capability response after the consumer becomes inactive', async () => {
    let complete: ((value: Awaited<ReturnType<typeof getCapabilities>>) => void) | undefined;
    vi.mocked(getCapabilities).mockReturnValue(
        new Promise((resolve) => {
            complete = resolve;
        }),
    );
    const {result, rerender} = renderHook(({enabled}) => useNativeGlassSupport(enabled), {
        initialProps: {enabled: true},
    });
    rerender({enabled: false});
    await act(async () => {
        complete?.({available: true, liquidGlass: true, engine: 'liquid-glass', platform: 'ios'});
    });
    expect(result.current).toBe(false);
});
