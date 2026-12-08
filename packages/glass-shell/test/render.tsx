import {render} from '@testing-library/react';
import {RouterProvider, createMemoryRouter} from 'react-router';
import {type GlassManifest, type GlassRouteObject, createGlassRoutes} from '../src';
import {manifest as billing, routes as billingRoutes} from '../examples/billing/app';
import {setCompactViewport} from './setup';

/** Mounts the example app (or another manifest) at `path` on a desktop or a phone. */
export function renderApp(
    path: string,
    {
        phone = false,
        manifest = billing,
        routes = billingRoutes,
    }: {phone?: boolean; manifest?: GlassManifest; routes?: GlassRouteObject[]} = {},
) {
    setCompactViewport(phone);
    const router = createMemoryRouter(createGlassRoutes({manifest, routes}), {
        initialEntries: [path],
    });
    return {router, ...render(<RouterProvider router={router} />)};
}
