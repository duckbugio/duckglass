import {act, screen, waitFor} from '@testing-library/react';
import {icons} from '@duckbugio/glass-icons';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    type GlassManifest,
    type GlassRouteObject,
    canvasColors,
    createGlassRoutes,
    defineManifest,
    defineSheet,
    glassRoute,
    useSheet,
} from '../src';
import {resolveScreen} from '../src/manifest/screen';
import {manifest as billing, routes as billingRoutes} from './fixtures/billing/app';
import {markPaid, resetData, useDueCount} from './fixtures/billing/data';
import {invoiceSheet} from './fixtures/billing/sheets';
import {renderApp} from './render';

afterEach(() => {
    resetData();
    vi.restoreAllMocks();
});

const load = async () => ({default: () => null});

describe('route handles', () => {
    it('merges section, layout and sheets up the match chain', () => {
        const notes = defineSheet({param: 'note', load});
        const routes = createGlassRoutes({
            manifest: billing,
            routes: [
                {
                    path: 'invoices',
                    handle: glassRoute({section: 'invoices', sheets: [invoiceSheet]}),
                    children: [
                        {
                            path: ':id/notes',
                            handle: glassRoute({
                                title: () => 'Notes',
                                parent: () => '/invoices',
                                sheets: [notes],
                            }),
                        },
                    ],
                },
            ],
        })[0].children as Parameters<typeof resolveScreen>[1];
        const notesScreen = resolveScreen(billing, routes, '/invoices/7/notes');
        expect(notesScreen.section?.id).toBe('invoices');
        expect(notesScreen.title).toBe('Notes');
        expect(notesScreen.backHref).toBe('/invoices');
        expect(notesScreen.sheets.map(({param}) => param)).toEqual(['invoice', 'note']);
    });

    it('keeps Back on a split screen but tells the desktop its parent stands beside it', () => {
        const routes = createGlassRoutes({
            manifest: billing,
            routes: [
                {
                    path: 'invoices',
                    handle: glassRoute({section: 'invoices'}),
                    children: [
                        {
                            path: ':id',
                            handle: glassRoute({
                                parent: () => '/invoices',
                                split: ({params}) => params.id !== 'solo',
                            }),
                        },
                    ],
                },
            ],
        })[0].children as Parameters<typeof resolveScreen>[1];
        const beside = resolveScreen(billing, routes, '/invoices/7');
        expect(beside).toMatchObject({backHref: '/invoices', root: false, split: true});
        expect(resolveScreen(billing, routes, '/invoices/solo').split).toBe(false);
        expect(resolveScreen(billing, routes, '/invoices').split).toBe(false);
    });

    it('refuses data-router fields, which the shell would silently ignore', () => {
        // Typed apps cannot write these; plain JavaScript and casts still can.
        const withLoader: GlassRouteObject[] = [
            Object.assign({path: 'invoices'}, {loader: () => null}),
        ];
        expect(() => createGlassRoutes({manifest: billing, routes: withLoader})).toThrow(
            /invoices sets `loader`/,
        );
        const lazyChild: GlassRouteObject[] = [
            {path: 'invoices', children: [Object.assign({path: 'x'}, {lazy: async () => ({})})]},
        ];
        expect(() => createGlassRoutes({manifest: billing, routes: lazyChild})).toThrow(/`lazy`/);
    });

    it('refuses two different sheets with one parameter on a screen', () => {
        const other = defineSheet({param: 'invoice', load});
        const routes: GlassRouteObject[] = [
            {
                path: 'invoices',
                handle: glassRoute({sheets: [invoiceSheet]}),
                children: [{path: 'x', handle: glassRoute({sheets: [other]})}],
            },
        ];
        expect(() => createGlassRoutes({manifest: billing, routes})).toThrow(
            /two sheets named "invoice"/,
        );
    });

    it('refuses a sheet parameter that selects a screen', () => {
        expect(() => defineSheet({param: 'tab', load})).toThrow(/selects a screen/);
    });

    it('warns when a page uses a sheet its route does not list', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const orphan = defineSheet({param: 'orphan', load});
        function Page() {
            useSheet(orphan);
            return <p>Orphan page</p>;
        }
        renderApp('/orphan', {
            routes: [
                ...billingRoutes,
                {path: 'orphan', element: <Page />, handle: glassRoute({section: 'invoices'})},
            ],
        });
        await screen.findByText('Orphan page');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('"orphan" sheet'));
    });
});

describe('defineManifest', () => {
    const section = <const Id extends string>(id: Id, group = 'main') => ({
        id,
        group,
        title: () => id,
        path: `/${id}`,
        icon: icons.fileText,
    });

    it('types route sections and refuses duplicate ids and undeclared groups', () => {
        const manifest = defineManifest({
            app: {name: 'Test'},
            groups: [{id: 'main'}],
            sections: [section('a'), section('b')],
            home: 'a',
        });
        expect(manifest.route({section: 'b'})).toEqual({glass: {section: 'b'}});
        // @ts-expect-error: not a section of the manifest
        manifest.route({section: 'c'});
        // @ts-expect-error: the example's sections are typed as well
        billing.route({section: 'customers'});
        expect(() =>
            defineManifest({
                app: {name: 'Test'},
                groups: [{id: 'main'}],
                sections: [section('a'), section('a')],
                home: 'a',
            }),
        ).toThrow(/two sections are named "a"/);
        expect(() =>
            defineManifest({
                app: {name: 'Test'},
                groups: [{id: 'main'}],
                sections: [section('a', 'other')],
                home: 'a',
            }),
        ).toThrow(/group "other"/);
    });
});

describe('manifest hooks', () => {
    it('run once per render of the shell, however many surfaces show the badge', async () => {
        let calls = 0;
        const manifest: GlassManifest = {
            ...billing,
            sections: billing.sections.map((item) =>
                item.id === 'invoices'
                    ? {
                          ...item,
                          useBadge: () => {
                              calls += 1;
                              return useDueCount();
                          },
                      }
                    : item,
            ),
        };
        // A nested phone screen draws the dock twice: live and in the Back preview.
        renderApp('/settings/profile', {phone: true, manifest});
        await screen.findByText('Email me');
        await waitFor(() => expect(document.querySelectorAll('.dg-mobile-nav').length).toBe(2));
        calls = 0;
        act(() => markPaid('1040'));
        expect(calls).toBe(1);
    });
});

describe('canvas', () => {
    it('gives the native window and a static page the colours the CSS mixes', () => {
        expect(canvasColors()).toEqual({light: '#edf0f7', dark: '#121621'});
        expect(canvasColors({accent: '#9555f6'})).toEqual({light: '#f1eff7', dark: '#181422'});
        expect(canvasColors({accent: '#2f6fed', accentDark: '#6b9bff'}).dark).toBe('#151822');
    });
});
