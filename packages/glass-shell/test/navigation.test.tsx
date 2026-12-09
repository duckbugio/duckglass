import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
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
});
