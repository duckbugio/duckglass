import {act, renderHook} from '@testing-library/react';
import {beforeEach, describe, expect, it} from 'vitest';

import {RAIL_WIDTH_DEFAULT, RAIL_WIDTH_MAX, useRailWidth} from './useRailWidth';

describe('useRailWidth', () => {
    beforeEach(() => localStorage.clear());

    it('keeps independent page widths after immediate navigation and remounting', () => {
        const people = renderHook(() => useRailWidth('app.people.railWidth'));
        act(() => people.result.current[1](350));
        people.unmount();

        const tasks = renderHook(() => useRailWidth('app.tasks.railWidth'));
        expect(tasks.result.current[0]).toBe(RAIL_WIDTH_DEFAULT);
        act(() => tasks.result.current[1](290));
        tasks.unmount();

        const restoredPeople = renderHook(() => useRailWidth('app.people.railWidth'));
        const restoredTasks = renderHook(() => useRailWidth('app.tasks.railWidth'));
        expect(restoredPeople.result.current[0]).toBe(350);
        expect(restoredTasks.result.current[0]).toBe(290);
    });

    it('clamps a stored width to the rail limits', () => {
        localStorage.setItem('app.people.railWidth', '900');
        const people = renderHook(() => useRailWidth('app.people.railWidth'));
        expect(people.result.current[0]).toBe(RAIL_WIDTH_MAX);
    });
});
