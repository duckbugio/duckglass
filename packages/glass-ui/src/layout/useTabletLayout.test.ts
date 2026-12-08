import {renderHook} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {useTabletLayout} from './useTabletLayout';

const screen = vi.hoisted(() => ({narrow: false}));
vi.mock('../lib/useMediaQuery', () => ({useMediaQuery: () => screen.narrow}));
afterEach(() => vi.restoreAllMocks());

it('treats a foldable iPhone as a tablet only while its large screen is open', () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    const {result, rerender} = renderHook(() => useTabletLayout());
    expect(result.current).toBe(true);
    screen.narrow = true;
    rerender();
    expect(result.current).toBe(false);
    agent.mockReturnValue('iPad');
    rerender();
    expect(result.current).toBe(true);
    screen.narrow = false;
    agent.mockReturnValue('Macintosh');
    rerender();
    expect(result.current).toBe(false);
});
