import {
    type ReactNode,
    createContext,
    useCallback,
    useContext,
    useLayoutEffect,
    useMemo,
    useState,
} from 'react';
import {createPortal} from 'react-dom';
import {useOptionalLayoutMedia} from './layoutMediaContext';
import {useSideBar} from '../platform/sideBar';
import {useMediaQuery} from '../lib/useMediaQuery';
import {getCompactMediaQuery} from './breakpoints';
import {
    NativeGlassHeaderSlotContext,
    NativeGlassScrollContext,
} from '../native/NativeGlassScrollContent';

import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
} from '../native/nativeSemanticSurface';

const MobileNativeHeaderContext = createContext<ReturnType<
    typeof createNativeSemanticSurface
> | null>(null);
export const useMobileNativeHeader = () => useContext(MobileNativeHeaderContext);

const MobileToolbarTargetContext = createContext<HTMLElement | null | undefined>(undefined);
const MobileToolbarTargetRefContext = createContext<
    ((node: HTMLDivElement | null) => void) | undefined
>(undefined);
export const MobileToolbarScopeContext = createContext(false);

export function useMobileToolbarScope() {
    const toolbar = useContext(MobileToolbarScopeContext);
    const narrow = useMediaQuery(getCompactMediaQuery());
    const media = useOptionalLayoutMedia();
    return toolbar && (media?.isMobileLayout ?? narrow);
}

/** The vertical system bar of an open foldable, when this toolbar's actions stand in it. */
export function useSideBarToolbarTarget() {
    const target = useContext(MobileToolbarTargetContext);
    const toolbar = useContext(MobileToolbarScopeContext);
    const mobile = useMobileToolbarScope();
    return useSideBar() !== null && toolbar && !mobile ? (target ?? null) : null;
}

type SearchDock = {
    target: HTMLElement | null;
    setTarget: (node: HTMLDivElement | null) => void;
    /** Whether a page search currently sits in the dock slot. */
    occupied: boolean;
    register: () => () => void;
};
const MobileSearchDockContext = createContext<SearchDock | undefined>(undefined);

export function MobileToolbarProvider({children}: {children: ReactNode}) {
    const [header] = useState(() => createNativeSemanticSurface('header'));
    const [target, setTarget] = useState<HTMLDivElement | null>(null);
    const [searchTarget, setSearchTarget] = useState<HTMLDivElement | null>(null);
    const [searchCount, setSearchCount] = useState(0);
    const register = useCallback(() => {
        setSearchCount((count) => count + 1);
        return () => setSearchCount((count) => count - 1);
    }, []);
    const dock = useMemo<SearchDock>(
        () => ({
            target: searchTarget,
            setTarget: setSearchTarget,
            occupied: searchCount > 0,
            register,
        }),
        [searchTarget, searchCount, register],
    );
    return (
        <MobileToolbarTargetRefContext.Provider value={setTarget}>
            <MobileToolbarTargetContext.Provider value={target}>
                <MobileSearchDockContext.Provider value={dock}>
                    <MobileNativeHeaderContext value={header}>{children}</MobileNativeHeaderContext>
                </MobileSearchDockContext.Provider>
            </MobileToolbarTargetContext.Provider>
        </MobileToolbarTargetRefContext.Provider>
    );
}

export function MobileToolbarTarget() {
    const ref = useContext(MobileToolbarTargetRefContext);
    return <div ref={ref} className="dg-mobile-header-toolbar" />;
}

/** Wide counterpart of the header target: a column in the vertical system bar. */
export function SideBarToolbarTarget() {
    const ref = useContext(MobileToolbarTargetRefContext);
    return useSideBar() === null ? null : <div ref={ref} className="dg-side-bar-toolbar" />;
}

/**
 * Search beside the dock, as the iOS 26 search tab: a circle at the trailing
 * edge of the tab bar, in thumb reach. Screens without a dock keep their
 * search in the header.
 */
export function MobileSearchDockTarget() {
    const dock = useContext(MobileSearchDockContext);
    return (
        <div ref={dock?.setTarget} className="dg-mobile-search-dock" data-toast-obstacle="search" />
    );
}

/** True while a page search sits beside the dock, so the dock leaves it room. */
export function useMobileSearchDocked() {
    return useContext(MobileSearchDockContext)?.occupied ?? false;
}

function DockedSearch({children, dock}: {children: ReactNode; dock: SearchDock}) {
    const {register} = dock;
    useLayoutEffect(register, [register]);
    return children;
}

/** Move the existing control, retaining its native anchor, state and route context. */
export function HeaderToolbarAction({
    children,
    slot = 'secondary',
    dockSearch = true,
}: {
    children: ReactNode;
    slot?: string;
    dockSearch?: boolean;
}) {
    const nativeHeader = useMobileNativeHeader();
    const headerTarget = useContext(MobileToolbarTargetContext);
    const dock = useContext(MobileSearchDockContext);
    const enabled = useMobileToolbarScope();
    const sideBar = useSideBarToolbarTarget();
    const docked = toolbarSearchDock(slot, dockSearch, enabled, dock);
    const target = docked?.target ?? headerTarget;
    if (enabled && target === null) return null;
    if (sideBar) {
        return createPortal(
            <NativeGlassScrollContext.Provider value={false}>
                <NativeSemanticSurfaceContext value={null}>{children}</NativeSemanticSurfaceContext>
            </NativeGlassScrollContext.Provider>,
            sideBar,
        );
    }
    const content =
        target && enabled
            ? createPortal(
                  <NativeGlassScrollContext.Provider value={false}>
                      <NativeGlassHeaderSlotContext value={slot}>
                          <NativeSemanticSurfaceContext value={docked ? null : nativeHeader}>
                              {children}
                          </NativeSemanticSurfaceContext>
                      </NativeGlassHeaderSlotContext>
                  </NativeGlassScrollContext.Provider>,
                  target,
              )
            : children;
    return docked ? <DockedSearch dock={docked}>{content}</DockedSearch> : content;
}

function toolbarSearchDock(
    slot: string,
    dockSearch: boolean,
    enabled: boolean,
    dock: SearchDock | undefined,
) {
    return dockSearch && slot === 'search' && enabled && dock?.target ? dock : null;
}
