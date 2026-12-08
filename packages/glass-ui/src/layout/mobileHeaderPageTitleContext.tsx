import {
    type ReactNode,
    createContext,
    useCallback,
    useContext,
    useId,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import type {IconSource} from '../lib/icons';

/**
 * The name of the entity a page shows (an open chat thread, say), in place of
 * the route's generic title in the mobile header, with an optional status line
 * under it as in the iOS navigation bar, optionally led by an icon (a clock
 * before a next run). Unlike the interactive title, it opens nothing and never
 * reaches settings layer headers.
 */
export type MobileHeaderPageTitle = {
    label: string;
    subtitle: string | null;
    subtitleIcon?: IconSource;
};

type RegisterPageTitle = (id: string, title: MobileHeaderPageTitle | null) => void;

const MobileHeaderPageTitleRegisterContext = createContext<RegisterPageTitle | null>(null);
const MobileHeaderPageTitleValueContext = createContext<MobileHeaderPageTitle | null>(null);

export function MobileHeaderPageTitleProvider({children}: {children: ReactNode}): ReactNode {
    const [titles, setTitles] = useState<(MobileHeaderPageTitle & {id: string})[]>([]);
    const register = useCallback<RegisterPageTitle>((id, title) => {
        setTitles((previous) => {
            const rest = previous.filter((item) => item.id !== id);
            return title ? [...rest, {id, ...title}] : rest;
        });
    }, []);
    const active = titles.length > 0 ? titles[titles.length - 1] : null;
    const value = useMemo(
        () =>
            active
                ? {
                      label: active.label,
                      subtitle: active.subtitle,
                      subtitleIcon: active.subtitleIcon,
                  }
                : null,
        [active],
    );
    return (
        <MobileHeaderPageTitleRegisterContext.Provider value={register}>
            <MobileHeaderPageTitleValueContext.Provider value={value}>
                {children}
            </MobileHeaderPageTitleValueContext.Provider>
        </MobileHeaderPageTitleRegisterContext.Provider>
    );
}

export function useActiveMobileHeaderPageTitle(): MobileHeaderPageTitle | null {
    return useContext(MobileHeaderPageTitleValueContext);
}

const clean = (text: string | null | undefined) => {
    const trimmed = text?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
};

export function useMobileHeaderPageTitle(
    label: string | null | undefined,
    subtitle?: string | null,
    subtitleIcon?: IconSource,
): void {
    const id = useId();
    const register = useContext(MobileHeaderPageTitleRegisterContext);
    const value = clean(label);
    const line = clean(subtitle);
    useLayoutEffect(() => {
        if (!register) return undefined;
        register(
            id,
            value
                ? {label: value, subtitle: line, subtitleIcon: line ? subtitleIcon : undefined}
                : null,
        );
        return () => register(id, null);
    }, [register, id, value, line, subtitleIcon]);
}
