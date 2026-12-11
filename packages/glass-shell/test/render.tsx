import {render} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {
    type GlassManifest,
    type GlassRootConfig,
    type GlassRouteObject,
    type GlassStartup,
    createGlassRoutes,
} from '../src';
import {manifest as billing, routes as billingRoutes} from './fixtures/billing/app';
import {setCompactViewport} from './setup';

/** Mounts the example app (or another manifest) at `path` on a desktop or a phone. */
export function renderApp(
    path: string,
    {
        phone = false,
        manifest = billing,
        routes = billingRoutes,
        startup,
        inRouter,
        onError,
    }: {
        phone?: boolean;
        manifest?: GlassManifest;
        routes?: GlassRouteObject[];
        startup?: GlassStartup;
        inRouter?: GlassRootConfig['inRouter'];
        onError?: GlassRootConfig['onError'];
    } = {},
) {
    setCompactViewport(phone);
    const router = createMemoryRouter(
        createGlassRoutes({manifest, routes, startup, inRouter, onError}),
        {
            initialEntries: [path],
        },
    );
    return {router, ...render(<RouterProvider router={router} />)};
}
