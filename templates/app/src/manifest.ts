import {icons} from '@duckbug/glass-icons';
import {t} from '@duckbug/glass-intl';
import {defineManifest} from '@duckbug/glass-shell';
import {signOut, useSignedOut} from './mock/session';
import {useDueCount} from './sections/invoices/data';
import {PlanFooter} from './sections/settings/PlanFooter';

/**
 * The app, declared once: sidebar, drawer, dock, native tab bar, titles, Back and the empty
 * state's icon all derive from this list. Titles are functions so they follow the language.
 */
export const manifest = defineManifest({
    app: {name: 'Billing'},
    groups: [{id: 'main'}],
    sections: [
        {
            id: 'invoices',
            group: 'main',
            title: () => t('nav.invoices'),
            path: '/invoices',
            icon: icons.fileText,
            useBadge: () => useDueCount(),
        },
        {
            id: 'settings',
            group: 'main',
            title: () => t('nav.settings'),
            path: '/settings',
            icon: icons.settings,
            // No list to search: the phone keeps no search circle beside the tab bar.
            dockSearch: false,
        },
    ],
    home: 'invoices',
    account: {
        title: () => t('nav.account'),
        useSubtitle: () => 'ada@example.com',
        useAvatar: () => ({name: 'Ada Lovelace'}),
        path: '/account',
        useMenu: () => [
            {id: 'signOut', text: t('account.signOut'), theme: 'danger', action: signOut},
        ],
    },
    signedOut: {
        useSignedOut,
        redirect: (returnTo) => `/login?returnTo=${encodeURIComponent(returnTo)}`,
    },
    // Desktop only (the web and macOS sidebar), as in DuckBug.
    sidebarFooter: PlanFooter,
});
