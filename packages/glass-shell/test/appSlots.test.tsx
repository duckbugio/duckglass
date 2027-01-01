import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {icons} from '@duckbugio/glass-icons';
import {type ReactNode, useSyncExternalStore} from 'react';
import {useLocation} from 'react-router';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {type GlassRouteObject, createGlassRoutes, defineManifest} from '../src';
import {resolveScreen} from '../src/manifest/screen';
import {manifest as billing, routes as billingRoutes} from './fixtures/billing/app';
import {resetData} from './fixtures/billing/data';
import {renderApp} from './render';

// The current organisation, as an app's store would hold it.
let org = '7';
const listeners = new Set<() => void>();
const setOrg = (next: string) => {
    org = next;
    listeners.forEach((listener) => listener());
};
const useOrg = () =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => org,
    );

afterEach(() => {
    window.localStorage.clear();
    resetData();
    setOrg('7');
});

const Page = ({name}: {name: string}) => <h1>{name}</h1>;

const orgManifest = defineManifest({
    ...billing,
    app: {name: 'Billing', useSubtitle: () => `Org ${useOrg()}`},
    sections: [
        {
            id: 'chats',
            group: 'main',
            title: () => 'Chats',
            path: '/orgs/:orgId/chats',
            usePath: () => `/orgs/${useOrg()}/chats`,
            icon: icons.bot,
        },
        ...billing.sections,
    ],
    home: 'chats',
});

const orgRoutes: GlassRouteObject[] = [
    {
        path: 'orgs/:orgId/chats',
        element: <Page name="Chats" />,
        handle: orgManifest.route({section: 'chats'}),
    },
    {
        path: 'orgs/:orgId/chats/:chatId',
        element: (
            <div data-dg-fixed-content>
                <Page name="Thread" />
            </div>
        ),
        handle: orgManifest.route({
            section: 'chats',
            layout: 'immersive',
            title: () => 'Thread',
            parent: ({params}) => `/orgs/${params.orgId}/chats`,
        }),
    },
    ...billingRoutes,
];

const navHrefs = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLAnchorElement>('.dg-shell-nav__item')].map((link) =>
        link.getAttribute('href'),
    );

describe('a section under runtime state (usePath)', () => {
    it('links to the live href and follows the state', async () => {
        const {container} = renderApp('/orgs/7/chats', {manifest: orgManifest, routes: orgRoutes});
        await screen.findByRole('heading', {name: 'Chats'});
        expect(navHrefs(container)[0]).toBe('/orgs/7/chats');
        act(() => setOrg('9'));
        expect(navHrefs(container)[0]).toBe('/orgs/9/chats');
    });

    it('matches its pattern, so every organisation is the same section', () => {
        const routes = createGlassRoutes({manifest: orgManifest, routes: orgRoutes})[0]
            .children as Parameters<typeof resolveScreen>[1];
        const screen9 = resolveScreen(orgManifest, routes, '/orgs/9/chats/3');
        expect(screen9.section?.id).toBe('chats');
        expect(screen9.backHref).toBe('/orgs/9/chats');
    });

    it('opens the home section at its live href', async () => {
        const {router} = renderApp('/', {manifest: orgManifest, routes: orgRoutes});
        await waitFor(() => expect(router.state.location.pathname).toBe('/orgs/7/chats'));
    });

    it('puts the app subtitle in the document title', async () => {
        renderApp('/orgs/7/chats', {manifest: orgManifest, routes: orgRoutes});
        await waitFor(() => expect(document.title).toBe('Chats · Billing · Org 7'));
    });

    it('places a route without a section handle by the pattern', () => {
        const plain: GlassRouteObject[] = [
            {path: 'orgs/:orgId/chats/:chatId/files', element: <Page name="Files" />},
        ];
        const routes = createGlassRoutes({manifest: orgManifest, routes: plain})[0]
            .children as Parameters<typeof resolveScreen>[1];
        expect(resolveScreen(orgManifest, routes, '/orgs/4/chats/1/files').section?.id).toBe(
            'chats',
        );
        expect(resolveScreen(orgManifest, routes, '/orgs/4/files').section).toBeUndefined();
    });

    it('refuses a pattern path without usePath', () => {
        expect(() =>
            defineManifest({
                ...billing,
                sections: [{...billing.sections[0], path: '/orgs/:orgId/invoices'}],
            }),
        ).toThrow(/no usePath/);
    });
});

describe('the immersive layout', () => {
    it('drops the dock on a phone and keeps the header with Back', async () => {
        const {container} = renderApp('/orgs/7/chats/3', {
            phone: true,
            manifest: orgManifest,
            routes: orgRoutes,
        });
        await screen.findByRole('heading', {name: 'Thread'});
        expect(container.querySelector('.dg-app-shell--immersive')).not.toBeNull();
        expect(container.querySelector('.dg-mobile-nav')).toBeNull();
        expect(document.documentElement).not.toHaveClass('dg-mobile-scrollbar-hidden');
    });

    it('keeps Back and the title on a desktop', async () => {
        const {container} = renderApp('/orgs/7/chats/3', {
            manifest: orgManifest,
            routes: orgRoutes,
        });
        await screen.findAllByRole('heading', {name: 'Thread'});
        expect(container.querySelector('.dg-desktop-heading')).toHaveTextContent('Thread');
    });

    it('keeps the dock on an ordinary screen of the same section', async () => {
        const {container} = renderApp('/orgs/7/chats', {
            phone: true,
            manifest: orgManifest,
            routes: orgRoutes,
        });
        await screen.findByRole('heading', {name: 'Chats'});
        expect(container.querySelector('.dg-app-shell--immersive')).toBeNull();
        expect(container.querySelector('.dg-mobile-nav')).not.toBeNull();
    });
});

describe('app content in the shell', () => {
    it('renders the account menu content and closes the popup from it', async () => {
        const manifest = defineManifest({
            ...billing,
            account: {
                ...(billing.account as NonNullable<typeof billing.account>),
                menu: ({close}) => (
                    <button type="button" onClick={close}>
                        Switch organisation
                    </button>
                ),
            },
        });
        const {container} = renderApp('/invoices', {manifest});
        fireEvent.click(await screen.findByText('Ada Lovelace', {selector: 'strong'}));
        const menu = container.querySelector('.dg-shell-profile-menu') as HTMLElement;
        await waitFor(() => expect(menu).toHaveClass('dg-shell-profile-menu--open'));
        fireEvent.click(screen.getByRole('button', {name: 'Switch organisation', hidden: true}));
        expect(menu).not.toHaveClass('dg-shell-profile-menu--open');
        // The flat items stay under the app's content.
        expect(menu).toHaveTextContent('Sign out');
    });

    it('shows the person on the popup card while the workspace stands at the foot', async () => {
        const manifest = defineManifest({
            ...billing,
            account: {
                ...(billing.account as NonNullable<typeof billing.account>),
                useAvatar: () => ({name: 'Acme'}),
                menu: () => <p>Switch organisation</p>,
                workspace: {
                    title: () => 'Organisations',
                    usePerson: () => ({name: 'Grace Hopper'}),
                },
            },
        });
        const {container} = renderApp('/invoices', {manifest});
        expect(await screen.findByText('Acme', {selector: 'strong'})).toBeInTheDocument();
        const card = container.querySelector('.dg-shell-account-card');
        expect(card).toHaveTextContent('Grace Hopper');
        expect(card).not.toHaveTextContent('Acme');
    });

    it('shows the workspace and the person apart in the phone menu', async () => {
        const manifest = defineManifest({
            ...billing,
            account: {
                ...(billing.account as NonNullable<typeof billing.account>),
                useAvatar: () => ({name: 'Acme'}),
                menu: () => <p>Switch organisation</p>,
                workspace: {
                    title: () => 'Organisations',
                    usePerson: () => ({name: 'Grace Hopper'}),
                },
            },
        });
        renderApp('/invoices', {manifest, phone: true});
        fireEvent.click(
            (await screen.findAllByRole('button', {name: 'Open navigation menu', hidden: true}))[0],
        );
        const menu = await waitFor(() => {
            const node = document.querySelector<HTMLElement>('.dg-mobile-menu');
            expect(node).not.toBeNull();
            return node as HTMLElement;
        });
        // The tab bar's account tab opens the person's settings: it shows the person.
        expect(document.querySelector('.dg-mobile-nav')).toHaveTextContent('GH');
        const [workspace, person] = menu.querySelectorAll<HTMLElement>(
            '.dg-mobile-menu__footer button',
        );
        expect(workspace).toHaveTextContent('Acme');
        expect(person).toHaveAccessibleName(/^Grace Hopper/);
        fireEvent.click(workspace);
        expect(await screen.findByText('Switch organisation')).toBeInTheDocument();
        expect(screen.queryByText('Sign out')).toBeNull();
        fireEvent.click(person);
        expect(await screen.findByText('Sign out')).toBeInTheDocument();
    });

    it('heads the groups of the phone menu that have a title', async () => {
        const [first, ...rest] = billing.groups;
        const manifest = defineManifest({
            ...billing,
            groups: [{...first, title: () => 'Money'}, ...rest],
        });
        renderApp('/invoices', {manifest, phone: true});
        fireEvent.click(
            (await screen.findAllByRole('button', {name: 'Open navigation menu', hidden: true}))[0],
        );
        const heading = await screen.findByRole('heading', {name: 'Money', hidden: true});
        expect(heading.closest('.dg-mobile-menu')).not.toBeNull();
        expect(document.querySelectorAll('.dg-shell-nav__group')).toHaveLength(1);
    });

    it('closes the phone menu with the button at its top', async () => {
        renderApp('/invoices', {phone: true});
        fireEvent.click(
            (await screen.findAllByRole('button', {name: 'Open navigation menu', hidden: true}))[0],
        );
        fireEvent.click(await screen.findByRole('button', {name: 'Close menu', hidden: true}));
        await waitFor(() => expect(document.querySelector('.dg-mobile-menu')).toBeNull());
    });

    it('mounts in-router providers that can read the location', async () => {
        const seen: string[] = [];
        const Probe = ({children}: {children: ReactNode}) => {
            seen.push(useLocation().pathname);
            return children;
        };
        renderApp('/invoices', {inRouter: Probe});
        await screen.findByText('#1040 · Ada Lovelace');
        expect(seen).toContain('/invoices');
    });

    it('reports a route render error to onError and shows the error page', async () => {
        const errors: unknown[] = [];
        const Broken = () => {
            throw new Error('page broke');
        };
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        renderApp('/broken', {
            routes: [{path: 'broken', element: <Broken />}, ...billingRoutes],
            onError: (error) => errors.push(error),
        });
        await waitFor(() => expect(errors).toHaveLength(1));
        expect((errors[0] as Error).message).toBe('page broke');
    });

    it('measures the overlay band where the content rests, not where a slide has moved it', async () => {
        // jsdom lays nothing out: a translated element reads as moved by its translation.
        class Matrix {
            e: number;
            f = 0;
            constructor(value: string) {
                this.e = Number(/translateX\((-?\d+)px\)/.exec(value)?.[1] ?? 0);
            }
        }
        const moved = (node: Element) =>
            [...document.querySelectorAll<HTMLElement>('[style*="translateX"]')]
                .filter((element) => element.contains(node))
                .reduce((sum, element) => sum + new Matrix(element.style.transform).e, 0);
        const style = window.getComputedStyle.bind(window);
        vi.stubGlobal('DOMMatrixReadOnly', Matrix);
        vi.spyOn(window, 'getComputedStyle').mockImplementation((node) => {
            const computed = style(node);
            const transform = (node as HTMLElement).style.transform || 'none';
            return new Proxy(computed, {
                get: (target, key): unknown =>
                    key === 'transform' ? transform : Reflect.get(target, key),
            });
        });
        const measured = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
        measured.mockImplementation(function (this: HTMLElement) {
            return new DOMRect(moved(this), 0, 390, 844);
        });
        try {
            const seen: {left: number; right: number; inset: number}[] = [];
            const manifest = defineManifest({
                ...billing,
                overlay: ({content, insets}) => {
                    seen.push({left: content.left, right: content.right, inset: insets.right});
                    return <div data-testid="pill" />;
                },
            });
            const view = renderApp('/invoices', {manifest});
            await screen.findByTestId('pill');
            // A tab swipe slides only the content; the chrome's probe stays where it is.
            const content = view.container.querySelector<HTMLElement>('.dg-app-shell__content');
            if (!content) throw new Error('The shell has no content area');
            content.style.transform = 'translateX(-66px)';
            const before = measured.mock.calls.length;
            window.dispatchEvent(new Event('resize'));
            await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
            // Measured again, and the band is still the one at rest.
            expect(measured.mock.calls.length).toBeGreaterThan(before);
            expect(seen.at(-1)).toEqual({left: 0, right: 390, inset: 0});
        } finally {
            vi.unstubAllGlobals();
            vi.restoreAllMocks();
        }
    });

    it('draws the overlay over signed-in screens with the content rect and chrome insets', async () => {
        const manifest = defineManifest({
            ...billing,
            overlay: ({content, insets}) => (
                <div data-testid="pill">
                    {content.width >= 0 && insets.top >= 0 ? 'Call in progress' : null}
                </div>
            ),
        });
        renderApp('/invoices', {manifest});
        expect(await screen.findByText('Call in progress')).toBeInTheDocument();
        // On the body, so a Back swipe that moves the shell leaves it in place.
        expect(document.body.querySelector(':scope > .dg-shell-overlay')).toContainElement(
            screen.getByTestId('pill'),
        );
    });
});
