import {icons} from '@duckbug/glass-icons';
import {lazy} from 'react';
import type {RouteObject} from 'react-router';
import {ACCOUNT_ID, type GlassManifest, glassRoute} from '../../src';
import {SETTINGS_PAGES, isSettingsPage, useDueCount} from './data';
import {AccountPage, SettingsDetailPage, SettingsHubPage} from './SettingsPages';
import {invoiceSheet} from './sheets';

const InvoicesPage = lazy(() => import('./InvoicesPage'));

/**
 * A two-section app: a list whose records open in a query-addressed sheet, and a settings hub
 * with a nested child route that has Back.
 */
export const manifest: GlassManifest = {
    app: {name: 'Billing'},
    groups: [{id: 'main'}],
    sections: [
        {
            id: 'invoices',
            group: 'main',
            title: () => 'Invoices',
            path: '/invoices',
            icon: icons.fileText,
            useBadge: () => useDueCount(),
        },
        {
            id: 'settings',
            group: 'main',
            title: () => 'Settings',
            path: '/settings',
            icon: icons.settings,
            search: 'none',
        },
    ],
    home: 'invoices',
    account: {
        title: () => 'Account',
        useSubtitle: () => 'ada@example.com',
        useAvatar: () => ({name: 'Ada Lovelace'}),
        path: '/account',
        useMenu: () => [
            {id: 'signOut', text: 'Sign out', theme: 'danger', action: () => undefined},
        ],
    },
};

export const routes: RouteObject[] = [
    {
        path: 'invoices',
        element: <InvoicesPage />,
        handle: glassRoute({section: 'invoices', sheets: [invoiceSheet]}),
    },
    {path: 'settings', element: <SettingsHubPage />, handle: glassRoute({section: 'settings'})},
    {
        path: 'settings/:page',
        element: <SettingsDetailPage />,
        handle: glassRoute({
            section: 'settings',
            title: ({params}) =>
                isSettingsPage(params.page) ? SETTINGS_PAGES[params.page] : 'Settings',
            parent: () => '/settings',
        }),
    },
    {path: 'account', element: <AccountPage />, handle: glassRoute({section: ACCOUNT_ID})},
];
