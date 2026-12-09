import {t} from '@duckbugio/glass-intl';
import {ACCOUNT_ID, type GlassRouteObject} from '@duckbugio/glass-shell';
import {lazy} from 'react';
import {manifest} from './manifest';
import {INVOICE_SETTINGS, isInvoiceSettings} from './sections/invoices/data';
import {historySheet, invoiceSheet} from './sections/invoices/sheets';
import {SETTINGS_PAGES, isSettingsPage} from './sections/settings/pages';

// Code splitting is React.lazy in `element`: the shell renders plain route objects.
const InvoicesPage = lazy(() => import('./sections/invoices/InvoicesPage'));
const InvoiceSettingsPage = lazy(() => import('./sections/invoices/InvoiceSettingsPage'));
const SettingsHubPage = lazy(() => import('./sections/settings/SettingsHubPage'));
const SettingsDetailPage = lazy(() => import('./sections/settings/SettingsDetailPage'));
const AccountPage = lazy(() => import('./sections/settings/AccountPage'));
const LoginPage = lazy(() => import('./login/LoginPage'));

export const routes: GlassRouteObject[] = [
    {
        path: 'invoices',
        element: <InvoicesPage />,
        handle: manifest.route({section: 'invoices', sheets: [invoiceSheet, historySheet]}),
    },
    {
        // The gear opens it as a layer over the list; a cold link opens it over `parent`.
        path: 'invoices/settings/:page?',
        element: <InvoiceSettingsPage />,
        handle: manifest.route({
            section: 'invoices',
            layer: 'settings',
            title: ({params}) =>
                isInvoiceSettings(params.page)
                    ? t(INVOICE_SETTINGS[params.page])
                    : t('invoices.settings'),
            parent: () => '/invoices',
        }),
    },
    {
        path: 'settings',
        element: <SettingsHubPage />,
        handle: manifest.route({section: 'settings'}),
    },
    {
        // A nested page: Back and the edge swipe return to the hub, rendered underneath.
        path: 'settings/:page',
        element: <SettingsDetailPage />,
        handle: manifest.route({
            section: 'settings',
            title: ({params}) =>
                isSettingsPage(params.page)
                    ? t(SETTINGS_PAGES[params.page].title)
                    : t('nav.settings'),
            parent: () => '/settings',
        }),
    },
    {path: 'account', element: <AccountPage />, handle: manifest.route({section: ACCOUNT_ID})},
    {path: 'login', element: <LoginPage />, handle: manifest.route({layout: 'standalone'})},
];
