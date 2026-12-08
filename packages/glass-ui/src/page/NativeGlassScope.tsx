import {type ReactNode, createContext, useContext} from 'react';
import {NativeGlassScopeContext} from '../native/NativeGlassScrollContent';

const NativeChromeScopeContext = createContext<string | undefined>(undefined);
const screenScopes = new Map<string, string>();

/** Query parameters that select a screen by default; sorting and filtering keep their hosts. */
export const SCREEN_QUERY_KEYS = ['tab', 'section'];

/**
 * A short, stable scope for one screen's native slots (native surface IDs are limited to 128
 * bytes, so route ids never go into them). A screen keeps its native slots when its Back
 * preview becomes the live page.
 */
export function nativeGlassScope(
    {pathname = '/', search = ''}: {pathname?: string; search?: string},
    selectionKeys: readonly string[] = SCREEN_QUERY_KEYS,
) {
    const query = new URLSearchParams(search);
    const screen = JSON.stringify([pathname, ...selectionKeys.map((key) => query.get(key))]);
    let scope = screenScopes.get(screen);
    if (!scope) {
        scope = `dg:${screenScopes.size}:`;
        screenScopes.set(screen, scope);
    }
    return scope;
}

/** The scope native chrome controls register in: the chrome owner's, else the screen's. */
export function useNativeChromeScope() {
    const chrome = useContext(NativeChromeScopeContext);
    const screen = useContext(NativeGlassScopeContext);
    return chrome ?? screen;
}

/**
 * Scopes native glass slots to one screen. `scope` names the screen's content slots;
 * `chromeScope` names the owner of its chrome (sibling roots share one, so switching between
 * them updates the existing chrome). The shell derives both from the route.
 */
export function NativeGlassScope({
    scope,
    chromeScope = scope,
    children,
}: {
    scope: string;
    chromeScope?: string;
    children: ReactNode;
}) {
    return (
        <NativeGlassScopeContext value={scope}>
            <NativeChromeScopeContext value={chromeScope}>{children}</NativeChromeScopeContext>
        </NativeGlassScopeContext>
    );
}
