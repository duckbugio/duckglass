import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {useSyncExternalStore} from 'react';
import type {RouteObject} from 'react-router';
import {expect, it} from 'vitest';
import {type GlassManifest, glassRoute} from '../src';
import {manifest as billing, routes as billingRoutes} from '../examples/billing/app';
import {renderApp} from './render';

/** A session store as an app keeps one: restoring, then signed in, signed out or retrying. */
function createSession(initial: 'restoring' | 'retry' | 'in' | 'out') {
    let state = initial;
    const listeners = new Set<() => void>();
    const subscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };
    const set = (next: typeof state) => {
        state = next;
        listeners.forEach((listener) => listener());
    };
    const useState = () => useSyncExternalStore(subscribe, () => state);
    // Manifest hooks are named as hooks, so they read the store like any hook.
    const useSignedOut = () => useState() === 'out';
    const useRestoring = () => {
        const current = useState();
        if (current === 'restoring') return true;
        if (current !== 'retry') return null;
        return (
            <button type="button" onClick={() => set('out')}>
                Retry
            </button>
        );
    };
    return {
        set,
        manifest: {
            ...billing,
            signedOut: {
                when: useSignedOut,
                redirect: (returnTo: string) => `/sign-in?returnTo=${encodeURIComponent(returnTo)}`,
                pending: useRestoring,
            },
        } satisfies GlassManifest,
    };
}

const routes: RouteObject[] = [
    ...billingRoutes,
    {
        path: 'sign-in',
        element: <div>Sign-in screen</div>,
        handle: glassRoute({layout: 'standalone'}),
    },
];

it('keeps the original route while the session restores, then shows it signed in', async () => {
    const session = createSession('restoring');
    const {router} = renderApp('/settings/profile', {manifest: session.manifest, routes});
    expect((await screen.findAllByRole('status')).length).toBeGreaterThan(0);
    expect(router.state.location.pathname).toBe('/settings/profile');
    expect(screen.queryByText('Email me')).toBeNull();
    act(() => session.set('in'));
    expect(await screen.findByText('Email me')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings/profile');
});

it('offers a retry without leaving the route, and signs out to the redirect with returnTo', async () => {
    const session = createSession('retry');
    const {router} = renderApp('/invoices?invoice=1042', {manifest: session.manifest, routes});
    fireEvent.click(await screen.findByRole('button', {name: 'Retry'}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(router.state.location.search).toBe(
        `?returnTo=${encodeURIComponent('/invoices?invoice=1042')}`,
    );
    expect(await screen.findByText('Sign-in screen')).toBeInTheDocument();
    expect(document.querySelector('.dg-app-shell')).toBeNull();
});
