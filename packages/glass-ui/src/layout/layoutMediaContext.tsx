import {type ReactNode, createContext, useContext, useMemo} from 'react';

export type LayoutMedia = {
    isMobileLayout: boolean;
};

const AppLayoutMediaContext = createContext<LayoutMedia | null>(null);

export function LayoutMediaProvider({
    isMobileLayout,
    children,
}: {
    isMobileLayout: boolean;
    children: ReactNode;
}): ReactNode {
    const value = useMemo(() => ({isMobileLayout}), [isMobileLayout]);
    return (
        <AppLayoutMediaContext.Provider value={value}>{children}</AppLayoutMediaContext.Provider>
    );
}

export function useLayoutMedia(): LayoutMedia {
    const ctx = useContext(AppLayoutMediaContext);
    if (!ctx) {
        throw new Error('useLayoutMedia must be used within LayoutMediaProvider');
    }
    return ctx;
}

export function useOptionalLayoutMedia(): LayoutMedia | null {
    return useContext(AppLayoutMediaContext);
}
