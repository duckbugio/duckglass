import {type MouseEvent as ReactMouseEvent, createContext, useContext, useMemo} from 'react';

import {spaLinkClickHandler} from './spaLinkClickHandler';

export type NavigateOptions = {
    /** Replace the current history entry instead of pushing one. */
    replace?: boolean;
    /** History state of the new entry (the shell marks entries a sheet opened). */
    state?: unknown;
};

export type LinkOptions = NavigateOptions & {
    /** A side effect of a plain click: close the drawer, dismiss the menu. */
    onNavigate?: () => void;
};

/** Props that make an element a real link: an `href` and a click that navigates in place. */
export type LinkProps = {
    href: string;
    onClick?: (event: ReactMouseEvent) => void;
};

/**
 * How the kit goes somewhere. The kit imports no router: an app (or `glass-shell`) supplies its
 * router through `NavigationProvider`; the default is plain document navigation, so the kit
 * works in a gallery, in tests and in a native sheet document.
 */
export type Navigation = {
    navigate(href: string, options?: NavigateOptions): void;
    linkProps(href: string, options?: LinkOptions): LinkProps;
    /**
     * Opens `href` outside the current view, for a modified click (Cmd/Ctrl/Shift/Alt) on a
     * native control: a new tab on the web, the browser from a desktop shell. Defaults to
     * `window.open(href, '_blank')`.
     */
    open?(href: string): void;
};

const documentNavigation: Navigation = {
    navigate(href, {replace} = {}) {
        if (replace) window.location.replace(href);
        else window.location.assign(href);
    },
    linkProps(href, {onNavigate} = {}) {
        return onNavigate ? {href, onClick: () => onNavigate()} : {href};
    },
    open(href) {
        window.open(href, '_blank', 'noopener');
    },
};

const NavigationContext = createContext<Navigation>(documentNavigation);

/** Supplies the app's router to the kit. */
export const NavigationProvider = NavigationContext.Provider;

/** The navigation the kit uses: the app's router, or plain document navigation. */
export const useNavigation = (): Navigation => useContext(NavigationContext);

/**
 * Builds a `Navigation` from a `navigate` function: a plain primary click navigates in place, a
 * modified click (Cmd/Ctrl/Shift/Alt, middle button) is left to the browser.
 */
export function createNavigation(
    navigate: Navigation['navigate'],
    open?: Navigation['open'],
): Navigation {
    return {
        navigate,
        open,
        linkProps: (href, {onNavigate, ...options} = {}) => ({
            href,
            onClick: spaLinkClickHandler(() => {
                onNavigate?.();
                navigate(href, options);
            }),
        }),
    };
}

/** `linkProps` of the current navigation, stable for one navigation. */
export const useLinkProps = (): Navigation['linkProps'] => {
    const navigation = useNavigation();
    return useMemo(() => navigation.linkProps, [navigation]);
};
