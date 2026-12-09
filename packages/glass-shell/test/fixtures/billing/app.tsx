import {icons} from '@duckbugio/glass-icons';
import {lazy} from 'react';
import {ACCOUNT_ID, type GlassRouteObject, defineManifest} from '../../../src';
import {
    INVOICE_SETTINGS,
    SETTINGS_PAGES,
    isInvoiceSettings,
    isSettingsPage,
    signOut,
    useDueCount,
    useSignedOut,
} from './data';
import {
    AccountPage,
    InvoiceSettingsPage,
    LoginPage,
    PlanFooter,
    SettingsDetailPage,
    SettingsHubPage,
} from './SettingsPages';
import {invoiceSheet} from './sheets';

const InvoicesPage = lazy(() => import('./InvoicesPage'));
const ContactsPage = lazy(() => import('./ContactsPage'));

/**
 * The typical app the starter copies: a list section whose records open in a query-addressed
 * sheet and whose settings open as a layer over it, a settings hub with a nested route that has
 * Back, an account with a list below it, a sidebar footer, and a standalone sign-in page for
 * signed-out visitors.
 */
export const manifest = defineManifest({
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
            // No list to search: the phone keeps no search circle beside the tab bar.
            dockSearch: false,
        },
    ],
    home: 'invoices',
    account: {
        title: () => 'Account',
        useSubtitle: () => 'ada@example.com',
        useAvatar: () => ({name: 'Ada Lovelace'}),
        path: '/account',
        useMenu: () => [{id: 'signOut', text: 'Sign out', theme: 'danger', action: signOut}],
    },
    signedOut: {
        useSignedOut,
        redirect: (returnTo) => `/login?returnTo=${encodeURIComponent(returnTo)}`,
    },
    sidebarFooter: PlanFooter,
});

export const routes: GlassRouteObject[] = [
    {
        path: 'invoices',
        element: <InvoicesPage />,
        handle: manifest.route({section: 'invoices', sheets: [invoiceSheet]}),
    },
    {
        // The gear opens it as a layer over the list; a cold link opens it over `parent`.
        path: 'invoices/settings/:page?',
        element: <InvoiceSettingsPage />,
        handle: manifest.route({
            section: 'invoices',
            layer: 'settings',
            title: ({params}) =>
                isInvoiceSettings(params.page) ? INVOICE_SETTINGS[params.page] : 'Invoice settings',
            parent: () => '/invoices',
        }),
    },
    {path: 'settings', element: <SettingsHubPage />, handle: manifest.route({section: 'settings'})},
    {
        path: 'settings/:page',
        element: <SettingsDetailPage />,
        handle: manifest.route({
            section: 'settings',
            title: ({params}) =>
                isSettingsPage(params.page) ? SETTINGS_PAGES[params.page] : 'Settings',
            parent: () => '/settings',
        }),
    },
    {path: 'account', element: <AccountPage />, handle: manifest.route({section: ACCOUNT_ID})},
    {
        // A list below the account: Back returns to it on every device.
        path: 'account/contacts',
        element: <ContactsPage />,
        handle: manifest.route({
            section: ACCOUNT_ID,
            title: () => 'Contacts',
            parent: () => '/account',
        }),
    },
    {path: 'login', element: <LoginPage />, handle: manifest.route({layout: 'standalone'})},
];
