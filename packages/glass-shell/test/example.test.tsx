import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {markPaid, resetData, signOut} from './fixtures/billing/data';
import {renderApp} from './render';

// The example is the typical app the starter copies: each piece of it works through the shell.

afterEach(() => {
    window.localStorage.clear();
    resetData();
});

const rows = () => screen.queryAllByText(/^#\d+ · /).map((row) => row.textContent);

describe('the example app', () => {
    it('filters the list by a facet', async () => {
        renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        expect(rows()).toHaveLength(24);
        const status = screen.getByText('Status').closest('summary') as HTMLElement;
        // A keyboard press opens the menu (a mouse opens it on hover).
        fireEvent.click(status, {detail: 0});
        fireEvent.click(await screen.findByRole('checkbox', {name: 'Due', hidden: true}));
        await waitFor(() => expect(rows()).toHaveLength(8));
    });

    it('marks every due invoice paid from the actions menu and the badge follows', async () => {
        const {container} = renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        const active = () => container.querySelector('.dg-shell-nav__item--active') as HTMLElement;
        expect(within(active()).getByText('8')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Invoice actions', hidden: true}));
        fireEvent.click(await screen.findByRole('menuitem', {name: 'Mark all paid', hidden: true}));
        await waitFor(() => expect(within(active()).queryByText('8')).toBeNull());
        expect(active().querySelector('.dg-shell-nav__badge')).toBeNull();
    });

    it('creates an invoice and opens it in a compact sheet with facts and a footer action', async () => {
        const {router} = renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        fireEvent.click(screen.getByRole('button', {name: 'New invoice', hidden: true}));
        await waitFor(() => expect(router.state.location.search).toBe('?invoice=1064'));
        await waitFor(() => expect(screen.getByText('Invoice 1064')).toBeInTheDocument());
        await screen.findByText('Amount');
        const sheet = document.querySelector('.dg-detail-sheet') as HTMLElement;
        expect(sheet).toHaveClass('dg-detail-sheet--compact');
        // The sheet scrolls its facts itself; the action floats in the kit's sheet footer.
        expect(sheet.querySelector('.dg-scroll-area .dg-sheet-fact')).not.toBeNull();
        const footer = sheet.querySelector('.dg-sheet-footer') as HTMLElement;
        fireEvent.click(within(footer).getByRole('button', {name: 'Mark paid', hidden: true}));
        expect(await within(sheet).findByText('Paid')).toBeInTheDocument();
        expect(sheet.querySelector('.dg-sheet-footer')).toBeNull();
    });

    it('names the phone header with the page title and a live subtitle', async () => {
        const {container} = renderApp('/invoices', {phone: true});
        await screen.findByText('#1040 · Ada Lovelace');
        const header = container.querySelector('.dg-mobile-header') as HTMLElement;
        expect(within(header).getByText('Invoices')).toBeInTheDocument();
        expect(await within(header).findByText('8 due')).toBeInTheDocument();
        act(() => markPaid('1040'));
        expect(await within(header).findByText('7 due')).toBeInTheDocument();
    });

    it('shows the sidebar footer above the account', async () => {
        const {container} = renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        const footer = container.querySelector('.dg-shell-sidebar__footer') as HTMLElement;
        expect(within(footer).getByText('Free plan · 24 of 100 invoices')).toBeInTheDocument();
    });

    it('keeps the sidebar footer out of the phone drawer, as DuckBug does', async () => {
        renderApp('/invoices', {phone: true});
        await screen.findByText('#1040 · Ada Lovelace');
        fireEvent.click(
            screen.getAllByRole('button', {name: 'Open navigation menu', hidden: true})[0],
        );
        const menu = await waitFor(() => {
            const node = document.querySelector('.dg-mobile-menu');
            expect(node).not.toBeNull();
            return node as HTMLElement;
        });
        expect(within(menu).getByText('Ada Lovelace')).toBeInTheDocument();
        expect(within(menu).queryByText('Free plan · 24 of 100 invoices')).toBeNull();
    });

    it('sends a signed-out visitor to the standalone sign-in page and back', async () => {
        const {router} = renderApp('/settings/profile');
        await screen.findByText('Email me');
        act(() => signOut());
        await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
        expect(document.querySelector('.dg-app-shell')).toBeNull();
        // A standalone page keeps the shell's canvas: launch, sign-in and app are one colour.
        expect(document.documentElement).toHaveClass('dg-shell-canvas');
        fireEvent.click(await screen.findByRole('button', {name: 'Sign in as Ada', hidden: true}));
        await waitFor(() => expect(router.state.location.pathname).toBe('/settings/profile'));
        expect(await screen.findByText('Email me')).toBeInTheDocument();
        expect(document.documentElement).toHaveClass('dg-shell-canvas');
    });

    it('signs out from the account menu', async () => {
        const {router} = renderApp('/invoices');
        await screen.findByText('#1040 · Ada Lovelace');
        fireEvent.click(screen.getByRole('button', {name: /Ada Lovelace/, hidden: true}));
        fireEvent.click(await screen.findByRole('menuitem', {name: 'Sign out', hidden: true}));
        await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    });

    it('keeps no search circle in the dock of a section without docked search', async () => {
        const {container} = renderApp('/settings', {phone: true});
        await screen.findByText('Workspace');
        expect(container.querySelector('.dg-mobile-nav')).not.toBeNull();
        expect(container.querySelector('.dg-mobile-nav--search')).toBeNull();
        expect(container.querySelector('.dg-mobile-search-dock')).toBeNull();
    });
});
