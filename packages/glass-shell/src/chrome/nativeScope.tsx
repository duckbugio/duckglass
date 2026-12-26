import {getCompactMediaQuery, useMediaQuery} from '@duckbugio/glass-ui';
import {NativeGlassScope, nativeGlassScope} from '@duckbugio/glass-ui/page';
import type {ReactNode} from 'react';
import {parsePath, useLocation} from 'react-router';
import {useManifest, useScreen} from '../app/context';
import {isTabRoot} from './tabs';

/** Root screens share one chrome owner: switching sections updates the existing native chrome. */
export const ROOT_CHROME_SCOPE = 'dg:root:';

/**
 * Scopes native glass slots to the screen at `href` (default: the current location). Its
 * content slots are the screen's own; its chrome slots are shared by every root, while a nested
 * screen owns its own, so a Back preview keeps its slots when it becomes the live page.
 */
export function ShellNativeGlassScope({href, children}: {href?: string; children: ReactNode}) {
    const location = useLocation();
    const parsed = href ? parsePath(href) : location;
    const route = {pathname: parsed.pathname ?? '/', search: parsed.search ?? ''};
    const manifest = useManifest();
    const screen = useScreen(route);
    // The sidebar shows every section as a root; a fixed dock only its tabs.
    const phone = useMediaQuery(getCompactMediaQuery());
    const root = phone ? isTabRoot(manifest, screen) : screen.root;
    const scope = nativeGlassScope(route);
    return (
        <NativeGlassScope scope={scope} chromeScope={root ? ROOT_CHROME_SCOPE : scope}>
            {children}
        </NativeGlassScope>
    );
}
