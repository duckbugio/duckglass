import {icons} from '@duckbugio/glass-icons';
import {t} from '@duckbugio/glass-intl';
import {defineManifest} from '@duckbugio/glass-shell';
import {createElement} from 'react';
import markUrl from './icons/mark.svg';
import {signOut, useSessionRestoring, useSignedOut, useUser} from './mock/session';
import {useDueCount} from './sections/invoices/data';
import {PlanFooter} from './sections/settings/PlanFooter';

/**
 * The app, declared once: sidebar, drawer, dock, native tab bar, titles, Back and the empty
 * state's icon all derive from this list. Titles are functions so they follow the language.
 */
export const manifest = defineManifest({
    // The collapsed rail shows the mark (the app icon's glyph, Lucide file-text, ISC); with
    // none it shows nothing, never an initial.
    app: {name: 'Billing', mark: createElement('img', {src: markUrl, alt: ''})},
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
        useSubtitle: () => useUser().email,
        useAvatar: () => ({name: useUser().name}),
        path: '/account',
        useMenu: () => [
            {id: 'signOut', text: t('account.signOut'), theme: 'danger', action: signOut},
        ],
    },
    signedOut: {
        useSignedOut,
        // While the stored session is restored the shell waits instead of showing sign-in.
        usePending: useSessionRestoring,
        redirect: (returnTo) => `/login?returnTo=${encodeURIComponent(returnTo)}`,
    },
    // Desktop only (the web and macOS sidebar), as in DuckBug.
    sidebarFooter: PlanFooter,
});
