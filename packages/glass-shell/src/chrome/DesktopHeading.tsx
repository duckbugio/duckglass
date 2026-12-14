import {type PageLead, PageLeadContext} from '@duckbugio/glass-ui/internal';
import {BackLink} from '@duckbugio/glass-ui/page';
import {type ReactNode, useMemo} from 'react';
import {useCoveredLocation, useScreen} from '../app/context';

/**
 * Back to the route's `parent` and the route's title on a screen below its section's root, where
 * the phone shows them in its navigation bar; null on a root and on a `split` screen. The screen is the covered page, so
 * a settings layer or a sheet over a list leaves the list as it was.
 */
function useDesktopLead(): PageLead | null {
    const covered = useCoveredLocation();
    const {root, split, backHref, layout, title} = useScreen(covered ?? undefined);
    return useMemo(
        () => (root || split || !backHref || layout === 'standalone' ? null : {backHref, title}),
        [root, split, backHref, layout, title],
    );
}

/**
 * Hands the lead to the route content on a desktop (the web, macOS, an iPad): a page's
 * `Toolbar` draws it first in its row. The content renders through a portal, outside the
 * shell's tree, so the lead is provided around it rather than by the chrome.
 */
export function PageLeadProvider({isMobile, children}: {isMobile: boolean; children: ReactNode}) {
    const lead = useDesktopLead();
    return <PageLeadContext value={isMobile ? null : lead}>{children}</PageLeadContext>;
}

/**
 * The desktop and macOS heading of every screen below its section's root that has no toolbar
 * to lead (a settings destination, a page without a toolbar, a board): Back and the title above
 * the page. The stylesheet hides it when the page's toolbar has drawn the lead.
 */
export function DesktopHeading() {
    const lead = useDesktopLead();
    if (!lead) return null;
    return (
        <header className="dg-desktop-heading">
            <BackLink to={lead.backHref} />
            <h1 className="dg-desktop-heading__title">{lead.title}</h1>
        </header>
    );
}
