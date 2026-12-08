import {t} from '@duckbug/glass-intl';
import {ACCOUNT_ID, type GlassRouteObject} from '@duckbug/glass-shell';
import {lazy} from 'react';
import {manifest} from './manifest';
import {isInvoiceSettings} from './sections/invoices/data';
import {invoiceSheet} from './sections/invoices/sheets';
import {isSettingsPage} from './sections/settings/pages';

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
                isInvoiceSettings(params.page)
                    ? t(`invoiceSettings.${params.page}`)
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
                isSettingsPage(params.page) ? t(`settings.${params.page}`) : t('nav.settings'),
            parent: () => '/settings',
        }),
    },
    {path: 'account', element: <AccountPage />, handle: manifest.route({section: ACCOUNT_ID})},
    {path: 'login', element: <LoginPage />, handle: manifest.route({layout: 'standalone'})},
];
