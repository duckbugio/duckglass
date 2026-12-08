import type {MouseEvent as ReactMouseEvent, ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {MemoryRouter, useLocation} from 'react-router';
import {describe, expect, it, vi} from 'vitest';

import {useSpaLinkProps} from './links';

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

const renderSpaLink = () =>
    renderHook(() => ({spaLinkProps: useSpaLinkProps(), location: useLocation()}), {
        wrapper: ({children}: {children: ReactNode}) => (
            <MemoryRouter initialEntries={['/dashboard']}>{children}</MemoryRouter>
        ),
    });

describe('useSpaLinkProps', () => {
    it('exposes a real href so the browser has something to open in a new tab', () => {
        const {result} = renderSpaLink();

        expect(result.current.spaLinkProps('/projects?tab=logs').href).toBe('/projects?tab=logs');
    });

    it('routes inside the current tab on a plain click', () => {
        const {result} = renderSpaLink();
        const preventDefault = vi.fn();
        const onNavigate = vi.fn();

        act(() =>
            result.current
                .spaLinkProps('/projects', {onNavigate})
                .onClick(clickEvent({preventDefault})),
        );

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(onNavigate).toHaveBeenCalledOnce();
        expect(result.current.location.pathname).toBe('/projects');
    });

    it('leaves a Cmd+click to the browser and keeps the current route', () => {
        const {result} = renderSpaLink();
        const preventDefault = vi.fn();
        const onNavigate = vi.fn();

        act(() =>
            result.current
                .spaLinkProps('/projects', {onNavigate})
                .onClick(clickEvent({metaKey: true, preventDefault})),
        );

        expect(preventDefault).not.toHaveBeenCalled();
        expect(onNavigate).not.toHaveBeenCalled();
        expect(result.current.location.pathname).toBe('/dashboard');
    });
});
