import {type ReactNode, createContext, useCallback, useContext, useMemo, useState} from 'react';

/**
 * An interactive title for the compact header: the page can offer its name as a control
 * ("Team ⌄") whose tap opens a picker, for example to switch the team. Without one the
 * header shows a static title. Mirrors the header lead context.
 */
export type MobileHeaderTitleAction = {
    label: string;
    onClick: () => void;
};

type RegisteredTitle = MobileHeaderTitleAction & {id: string};
type RegisterTitle = (title: RegisteredTitle) => () => void;

const MobileHeaderTitleRegisterContext = createContext<RegisterTitle | null>(null);
const MobileHeaderTitleValueContext = createContext<MobileHeaderTitleAction | null>(null);

export function MobileHeaderTitleProvider({children}: {children: ReactNode}): ReactNode {
    const [titles, setTitles] = useState<RegisteredTitle[]>([]);

    const register = useCallback<RegisterTitle>((title) => {
        setTitles((prev) => {
            const index = prev.findIndex((item) => item.id === title.id);
            if (index === -1) return [...prev, title];
            const next = [...prev];
            next[index] = title;
            return next;
        });
        return () => setTitles((prev) => prev.filter((item) => item.id !== title.id));
    }, []);

    const active = titles.length > 0 ? titles[titles.length - 1] : null;
    const value = useMemo<MobileHeaderTitleAction | null>(
        () => (active ? {label: active.label, onClick: active.onClick} : null),
        [active],
    );

    return (
        <MobileHeaderTitleRegisterContext.Provider value={register}>
            <MobileHeaderTitleValueContext.Provider value={value}>
                {children}
            </MobileHeaderTitleValueContext.Provider>
        </MobileHeaderTitleRegisterContext.Provider>
    );
}

export function useActiveMobileHeaderTitle(): MobileHeaderTitleAction | null {
    return useContext(MobileHeaderTitleValueContext);
}
