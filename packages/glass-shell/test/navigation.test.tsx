import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {BackLink, Page, Toolbar} from '@duckbugio/glass-ui/page';
import {afterEach, describe, expect, it} from 'vitest';
import {icons} from '@duckbugio/glass-icons';
import {ACCOUNT_ID} from '../src';
import {manifest as billing, routes as billingRoutes} from './fixtures/billing/app';
import {markPaid, resetData} from './fixtures/billing/data';
import {renderApp} from './render';

afterEach(() => {
    window.localStorage.clear();
    resetData();
});

const navLinks = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLAnchorElement>('.dg-shell-nav__item')].map((link) => [
        link.textContent?.replace(/\d+$/, '').trim(),
        link.getAttribute('href'),
    ]);

describe('desktop chrome derived from the manifest', () => {
    it('lists the sections in manifest order, marks the active one and shows its badge', async () => {
        const {container} = renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        expect(navLinks(container)).toEqual([
            ['Invoices', '/invoices'],
            ['Settings', '/settings'],
        ]);
        const active = container.querySelector('.dg-shell-nav__item--active');
        expect(active).toHaveTextContent('Invoices');
        expect(within(active as HTMLElement).getByText('8')).toBeInTheDocument();
        expect(screen.getByText('Ada Lovelace', {selector: 'strong'})).toBeInTheDocument();
        await waitFor(() => expect(document.title).toBe('Invoices · Billing'));
    });

    it('re-renders a section badge from its useBadge hook', async () => {
        const {container} = renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        const active = () => container.querySelector('.dg-shell-nav__item--active') as HTMLElement;
        expect(within(active()).getByText('8')).toBeInTheDocument();
        act(() => markPaid('1040'));
        expect(within(active()).getByText('7')).toBeInTheDocument();
    });

    it('opens the home section at /', async () => {
        const {router} = renderApp('/');
        await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
    });

    it('opens a record in a query-addressed sheet over its list and closes back to it', async () => {
        const {router} = renderApp('/invoices');
        fireEvent.click(await screen.findByText('#1042 · Alan Turing'));
        await waitFor(() => expect(router.state.location.search).toBe('?invoice=1042'));
        await waitFor(() => expect(screen.getByText('Invoice 1042')).toBeInTheDocument());
        // The list stays mounted under the sheet.
        expect(screen.getByText('#1040 · Ada Lovelace')).toBeInTheDocument();
        fireEvent.click(await screen.findByRole('button', {name: 'Close', hidden: true}));
        await waitFor(() => expect(router.state.location.search).toBe(''));
        expect(router.state.historyAction).toBe('POP');
    });

    it('heads a child screen with Back to its parent and its title, never a root', async () => {
        const {container, router} = renderApp('/settings/notifications');
        const heading = await screen.findByRole('heading', {level: 1, name: 'Notifications'});
        const header = heading.closest('.dg-desktop-heading') as HTMLElement;
        expect(header.parentElement).toHaveClass('dg-app-shell__content');
        const back = within(header).getByLabelText('Back');
        expect(back).toHaveAttribute('href', '/settings');
        fireEvent.click(back);
        await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
        expect(container.querySelector('.dg-desktop-heading')).toBeNull();
    });

    it('leads the toolbar of a list below a section root with Back and its title', async () => {
        const {container, router} = renderApp('/account/contacts');
        const heading = await screen.findByRole('heading', {level: 1, name: 'Contacts'});
        const lead = heading.closest('.dg-toolbar__lead') as HTMLElement;
        expect(lead.closest('.dg-rail-layout__toolbar')).not.toBeNull();
        // The toolbar draws it, so the shell adds no second heading above the list.
        expect(screen.getAllByRole('heading', {level: 1})).toHaveLength(1);
        expect(lead.nextElementSibling).toHaveTextContent('New contact');
        const back = within(lead).getByLabelText('Back');
        expect(back).toHaveAttribute('href', '/account');
        fireEvent.click(back);
        await waitFor(() => expect(router.state.location.pathname).toBe('/account'));
        expect(container.querySelector('.dg-toolbar__lead, .dg-desktop-heading')).toBeNull();
    });

    it("lets the page's own Back in its toolbar replace the lead's", async () => {
        const routes = [
            ...billingRoutes,
            {
                path: 'account/archive',
                element: (
                    <Page>
                        <Toolbar>
                            <BackLink to="/settings" label="All settings" />
                        </Toolbar>
                    </Page>
                ),
                handle: billing.route({
                    section: ACCOUNT_ID,
                    title: () => 'Archive',
                    parent: () => '/account',
                }),
            },
        ];
        renderApp('/account/archive', {routes});
        const heading = await screen.findByRole('heading', {level: 1, name: 'Archive'});
        const toolbar = heading.closest('.dg-rail-layout__toolbar') as HTMLElement;
        const links = within(toolbar).getAllByRole('link');
        expect(links).toHaveLength(1);
        expect(links[0]).toHaveAttribute('href', '/settings');
        expect(links[0]).toHaveAccessibleName('All settings');
    });

    it('heads a framed page without a toolbar from the shell', async () => {
        const routes = [
            ...billingRoutes,
            {
                path: 'account/board',
                element: (
                    <Page>
                        <p>Board</p>
                    </Page>
                ),
                handle: billing.route({
                    section: ACCOUNT_ID,
                    title: () => 'Board',
                    parent: () => '/account',
                }),
            },
        ];
        const {container} = renderApp('/account/board', {routes});
        const heading = await screen.findByRole('heading', {level: 1, name: 'Board'});
        expect(heading.closest('.dg-desktop-heading')?.parentElement).toHaveClass(
            'dg-app-shell__content',
        );
        expect(container.querySelector('.dg-toolbar__lead')).toBeNull();
    });

    for (const phone of [false, true]) {
        it(`gives a split screen Back ${phone ? 'on a phone' : 'nowhere on a desktop'}`, async () => {
            const routes = [
                ...billingRoutes,
                {
                    path: 'account/board',
                    element: (
                        <Page>
                            <p>Board</p>
                        </Page>
                    ),
                    handle: billing.route({
                        section: ACCOUNT_ID,
                        title: () => 'Board',
                        parent: () => '/account',
                        split: true,
                    }),
                },
            ];
            const {container} = renderApp('/account/board', {routes, phone});
            await screen.findByText('Board', {selector: 'p'});
            expect(container.querySelector('.dg-desktop-heading, .dg-toolbar__lead')).toBeNull();
            expect(container.querySelector('a[href="/account"][aria-label="Back"]') !== null).toBe(
                phone,
            );
        });
    }

    it('draws no heading over a list or under a settings layer', async () => {
        const {container} = renderApp('/invoices/settings');
        await screen.findByText('#1040 · Ada Lovelace');
        expect(container.querySelector('.dg-desktop-heading')).toBeNull();
    });

    it('replaces a cold deep link to a sheet when it closes', async () => {
        const {router} = renderApp('/invoices?invoice=1043');
        fireEvent.click(await screen.findByRole('button', {name: 'Close', hidden: true}));
        await waitFor(() => expect(router.state.location.search).toBe(''));
        expect(router.state.historyAction).toBe('REPLACE');
    });
});

describe('phone chrome derived from the manifest', () => {
    const dock = (container: HTMLElement) =>
        [...container.querySelectorAll('.dg-bottom-navigation__item')].map((item) =>
            item.getAttribute('href'),
        );

    it('docks the first group with the account and shows Menu on a root screen', async () => {
        const {container} = renderApp('/invoices', {phone: true});
        await screen.findByText('#1040 · Ada Lovelace');
        expect(dock(container)).toEqual(['/invoices', '/settings', '/account']);
        const header = container.querySelector('.dg-mobile-header') as HTMLElement;
        expect(within(header).getByText('Invoices')).toBeInTheDocument();
        expect(within(header).queryByLabelText('Back')).toBeNull();
    });

    it('leads a root screen with the menu button unless the manifest turns the phone menu off', async () => {
        const first = renderApp('/invoices', {phone: true});
        expect(await screen.findByLabelText('Open navigation menu')).toBeInTheDocument();
        first.unmount();
        renderApp('/invoices', {phone: true, manifest: {...billing, phoneMenu: false}});
        await screen.findByText('#1040 · Ada Lovelace');
        expect(screen.queryByLabelText('Open navigation menu')).toBeNull();
    });

    it("docks the account with the manifest's icon instead of the initials", async () => {
        const {container} = renderApp('/invoices', {
            phone: true,
            manifest: {
                ...billing,
                account: billing.account && {...billing.account, icon: icons.circleUser},
            },
        });
        await screen.findByText('#1040 · Ada Lovelace');
        const account = container.querySelector('.dg-bottom-navigation__item[href="/account"]');
        expect(account).not.toBeNull();
        expect(account?.querySelector('[data-ui-avatar]')).toBeNull();
    });

    it('shows a list below a section root with Back in the header, not in its toolbar', async () => {
        const {container} = renderApp('/account/contacts', {phone: true});
        const header = container.querySelector('.dg-mobile-header') as HTMLElement;
        expect(await within(header).findByText('Contacts')).toBeInTheDocument();
        expect(await within(header).findByLabelText('Back')).toHaveAttribute('href', '/account');
        expect(container.querySelector('.dg-toolbar__lead, .dg-desktop-heading')).toBeNull();
    });

    it('shows Back to the parent route on a child screen and keeps the section active', async () => {
        const {container} = renderApp('/settings/notifications', {phone: true});
        const header = container.querySelector('.dg-mobile-header') as HTMLElement;
        expect(await within(header).findByText('Notifications')).toBeInTheDocument();
        expect(await within(header).findByLabelText('Back')).toHaveAttribute('href', '/settings');
        expect(
            container.querySelector('.dg-bottom-navigation__item_active')?.getAttribute('href'),
        ).toBe('/settings');
    });

    it('keeps the covered page in the header while a sheet is open', async () => {
        const {container} = renderApp('/invoices?invoice=1042', {phone: true});
        await waitFor(() => expect(screen.getByText('Invoice 1042')).toBeInTheDocument());
        const header = container.querySelector('.dg-mobile-header') as HTMLElement;
        expect(within(header).getByText('Invoices')).toBeInTheDocument();
    });

    it('returns a phone screen on Back to where it was left, and opens a new one at its top', async () => {
        const {container, router} = renderApp('/invoices', {phone: true});
        await screen.findByText('#1042 · Alan Turing');
        const main = container.querySelector('main') as HTMLElement;
        const scrolls: number[] = [];
        main.scrollTo = ((options: ScrollToOptions) =>
            scrolls.push(options.top ?? 0)) as typeof main.scrollTo;
        main.scrollTop = 300;
        fireEvent.scroll(main);
        await act(() => router.navigate('/account/contacts'));
        expect(scrolls).toEqual([0]);
        await act(() => router.navigate(-1));
        await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
        expect(scrolls.at(-1)).toBe(300);
    });
});
