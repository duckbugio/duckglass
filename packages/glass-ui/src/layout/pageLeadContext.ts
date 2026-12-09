import {createContext} from 'react';

/**
 * Back and the title of a desktop screen below its section's root, where the phone shows them
 * in its navigation bar. `glass-shell` supplies it around the route content on the web, macOS
 * and an iPad; the page's `Toolbar` draws it first in its row. The kit never reads the route.
 */
export type PageLead = {backHref: string; title: string};

export const PageLeadContext = createContext<PageLead | null>(null);

/** A Back the page placed in its own toolbar: it replaces the lead's, never stands beside it. */
export type PageLeadBack = {to: string; label?: string; onBack?: () => void};

export const PageLeadBackContext = createContext<((back: PageLeadBack | null) => void) | null>(
    null,
);
