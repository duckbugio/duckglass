import {inheritTextSize} from '../platform/dynamicType';
import {
    type PropsWithChildren,
    type RefObject,
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import {isTauri} from '@tauri-apps/api/core';
import {
    type Presentation,
    acquirePresentation,
    getCapabilities,
    whenNativeIdle,
} from '@duckbugio/glass-native';
import {NativeGlassScopeContext} from './NativeGlassScrollContent';
import {beginOverlayPresentation} from '../core/useOverlayLayer';
import {followSheetSideBar} from '../platform/sideBar';
import {nativePresentationRegions, observePresentationRegions} from './nativePresentationRegions';
import {useCompactViewport} from '../layout/useCompactViewport';

const DocumentContext = createContext<Document | undefined>(undefined);
const NativeSheetContext = createContext({active: false, closing: false});
export const useNativeSheet = () => useContext(NativeSheetContext);
const SurfaceContext = createContext<((surface: HTMLElement) => () => void) | undefined>(undefined);
const documents: Document[] = [];
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
export const usePresentationDocument = () => useContext(DocumentContext) ?? document;
export const useTopPresentationDocument = () =>
    useSyncExternalStore(subscribe, () => documents.at(-1) ?? document);

const usePendingPresentation = (open: boolean, pending: boolean) => {
    const release = useRef<(() => void) | undefined>(undefined);
    const finish = () => {
        const current = release.current;
        release.current = undefined;
        current?.();
    };
    useLayoutEffect(() => {
        if (open && pending) release.current ??= beginOverlayPresentation();
        else if (!open) finish();
    }, [open, pending]);
    // Child modal effects register their layer before this parent releases acquisition intent.
    useEffect(() => {
        if (!pending) finish();
    }, [pending]);
    useLayoutEffect(() => finish, []);
};

type NativeSheetOptions = {
    mode: 'compact' | 'large';
    expandable: boolean;
    dismissible: boolean;
    controlled: boolean;
    /** iOS: over the whole screen, sheets included, with no system transition. */
    fullScreen?: boolean;
};
const useSheetEvents = (
    nativeSheet: boolean,
    current: {current: Presentation | null},
    dismiss: (closed: boolean) => void,
    dispose: () => void,
    setPresentation: (value: Presentation | null | undefined) => void,
    setNativeSheet: (value: boolean) => void,
) => {
    useEffect(() => {
        const closed = (event: Event) => {
            if ((event as CustomEvent<{id: string}>).detail.id !== current.current?.id) return;
            const wasSheet =
                nativeSheet &&
                Boolean((event as CustomEvent<{userDismissed?: boolean}>).detail.userDismissed);
            dispose();
            setPresentation(undefined);
            setNativeSheet(false);
            if (wasSheet) dismiss(true);
        };
        const requestDismiss = (event: Event) => {
            if (
                nativeSheet &&
                (event as CustomEvent<{id: string}>).detail.id === current.current?.id
            )
                dismiss(false);
        };
        window.addEventListener('native-glass:presentation-closed', closed);
        window.addEventListener('native-glass:sheet-dismiss-requested', requestDismiss);
        return () => {
            window.removeEventListener('native-glass:presentation-closed', closed);
            window.removeEventListener('native-glass:sheet-dismiss-requested', requestDismiss);
        };
    }, [nativeSheet]);
};

/**
 * The person swiped the sheet away. An owner that closes later than this commit (a route change
 * is a transition) is still `open` here and must not get a second sheet.
 */
const useDismissedSheet = (open: boolean, onDismiss?: () => void) => {
    const [dismissed, setDismissed] = useState(false);
    useEffect(() => {
        if (!open) setDismissed(false);
    }, [open]);
    const request = useRef(onDismiss);
    request.current = onDismiss;
    const dismiss = (closed: boolean) => {
        if (closed) setDismissed(true);
        request.current?.();
    };
    return {dismissed, dismiss};
};

const usePresentationLease = (
    open: boolean,
    sheet?: NativeSheetOptions,
    onDismiss?: () => void,
) => {
    const [nativeSheet, setNativeSheet] = useState(false);
    const {dismissed, dismiss} = useDismissedSheet(open, onDismiss);
    const [presentation, setPresentation] = useState<Presentation | null | undefined>(() =>
        isTauri() ? undefined : null,
    );
    const current = useRef<Presentation | null>(null);
    const stopSideBar = useRef<() => void>(undefined);
    usePendingPresentation(open && !dismissed, presentation === undefined);
    const dispose = () => {
        const lease = current.current;
        if (!lease) return;
        current.current = null;
        stopSideBar.current?.();
        const index = documents.indexOf(lease.document);
        if (index >= 0) documents.splice(index, 1);
        publish();
        lease.close().catch(() => undefined);
    };
    useEffect(() => {
        if (!open || dismissed || presentation !== undefined) return undefined;
        let cancelled = false;
        getCapabilities()
            .then(async (capabilities) => {
                if (!capabilities.presentations) {
                    if (!cancelled) setPresentation(null);
                    return;
                }
                const useSheet = Boolean(
                    sheet && capabilities.nativeSheets && capabilities.platform === 'ios',
                );
                const lease = await acquirePresentation(useSheet ? {sheet} : undefined);
                if (cancelled) {
                    await lease.close();
                    return;
                }
                inheritTextSize(document, lease.document);
                lease.document.documentElement.dataset.nativePresentation = '';
                lease.document.body.dataset.nativePresentation = '';
                current.current = lease;
                if (useSheet) stopSideBar.current = followSheetSideBar(lease.document);
                setNativeSheet(useSheet);
                setPresentation(lease);
            })
            .catch(() => {
                if (!cancelled) setPresentation(null);
            });
        return () => {
            cancelled = true;
        };
    }, [open, dismissed, presentation]);
    useEffect(() => {
        if (open || !nativeSheet || !current.current) return;
        const lease = current.current;
        lease
            .close()
            .catch(() => undefined)
            .finally(() => {
                if (current.current !== lease) return;
                dispose();
                setPresentation(undefined);
                setNativeSheet(false);
            });
    }, [open, nativeSheet]);
    useEffect(() => () => dispose(), []);
    useSheetEvents(nativeSheet, current, dismiss, dispose, setPresentation, setNativeSheet);
    return {presentation, current, dispose, setPresentation, nativeSheet, setNativeSheet};
};

type AttachmentLifecycle = {
    current: () => boolean;
    fail: () => void;
    detach: () => void;
};

const measurePresentation = (surface: HTMLElement, owner: Window, sheet?: NativeSheetOptions) => {
    const rect = surface.getBoundingClientRect();
    const style = owner.getComputedStyle(surface);
    const dialog = sheet && surface.querySelector<HTMLElement>('.dg-dialog');
    const body = dialog?.querySelector<HTMLElement>(':scope > .dg-dialog__body');
    // The WebKit viewport can already be clamped to the current detent.
    const contentHeight = dialog
        ? dialog.scrollHeight + (body ? Math.max(0, body.scrollHeight - body.clientHeight) : 0)
        : rect.height;
    const value = {
        frame: {x: rect.x, y: rect.y, width: rect.width, height: rect.height},
        radius: parseFloat(style.borderTopLeftRadius) || 0,
        regions: nativePresentationRegions(surface),
        backdropOpacity:
            (parseFloat(style.getPropertyValue('--dg-sheet-dim')) || 0) *
            Number(style.getPropertyValue('--dg-sheet-progress').trim() || '1'),
        dark: owner
            .getComputedStyle(surface.ownerDocument.documentElement)
            .colorScheme.includes('dark'),
        // A bare surface paints its own backdrop: no system material behind it.
        material: surface.matches(
            '.dg-modal__surface:not(.dg-drawer-surface):not(.dg-modal__surface--bare)',
        ),
        sheet,
        contentHeight,
        visible: true,
    };
    const key = JSON.stringify({
        value,
        viewport: {
            x: owner.visualViewport?.offsetLeft ?? 0,
            y: owner.visualViewport?.offsetTop ?? 0,
            width: owner.innerWidth,
            height: owner.visualViewport?.height ?? owner.innerHeight,
        },
    });
    return {value, key};
};

const attachPresentationSurface = (
    surface: HTMLElement,
    lease: Presentation,
    lifecycle: AttachmentLifecycle,
    sheetOptions: () => NativeSheetOptions | undefined,
) => {
    const owner = surface.ownerDocument.defaultView ?? window;
    let attached = true;
    const isCurrent = () => attached && lifecycle.current();
    let geometry = '';
    let geometryUpdate = Promise.resolve();
    const update = () => {
        const {value, key} = measurePresentation(surface, owner, sheetOptions());
        if (geometry === key) return geometryUpdate;
        geometry = key;
        geometryUpdate = lease.update(value);
        return geometryUpdate;
    };
    const refresh = () => {
        update().catch(() => undefined);
    };
    const stopObserving = observePresentationRegions(surface, refresh);
    owner.addEventListener('native-glass:sheet-options-changed', refresh);
    owner.addEventListener('resize', refresh);
    owner.visualViewport?.addEventListener('resize', refresh);
    owner.visualViewport?.addEventListener('scroll', refresh);
    if (!documents.includes(lease.document)) {
        documents.push(lease.document);
        publish();
    }
    update()
        .then(() => whenNativeIdle(lease.document))
        .then(async () => {
            while (isCurrent()) {
                const pending = update();
                await pending;
                if (pending !== geometryUpdate) continue;
                if (isCurrent()) await lease.show();
                return;
            }
        })
        .catch(() => {
            if (isCurrent()) lifecycle.fail();
        });
    return () => {
        attached = false;
        stopObserving();
        owner.removeEventListener('native-glass:sheet-options-changed', refresh);
        owner.removeEventListener('resize', refresh);
        owner.visualViewport?.removeEventListener('resize', refresh);
        owner.visualViewport?.removeEventListener('scroll', refresh);
        lifecycle.detach();
    };
};

/** Keep one React owner and one document for the entire visible lifetime of an overlay. */
export function NativePresentation({
    open,
    children,
    sheet,
    onDismiss,
}: PropsWithChildren<{open: boolean; sheet?: NativeSheetOptions; onDismiss?: () => void}>) {
    const parent = usePresentationDocument();
    const scope = useContext(NativeGlassScopeContext);
    const {presentation, current, dispose, setPresentation, nativeSheet, setNativeSheet} =
        usePresentationLease(open, sheet, onDismiss);
    useCompactViewport(
        Boolean(presentation && parent.documentElement.classList.contains('dg-mobile-viewport')),
        presentation?.document,
    );
    const latestSheet = useRef(sheet);
    latestSheet.current = sheet;
    useEffect(() => {
        presentation?.document.defaultView?.dispatchEvent(
            new Event('native-glass:sheet-options-changed'),
        );
    }, [presentation, sheet?.mode, sheet?.expandable, sheet?.dismissible, sheet?.controlled]);
    const latestOpen = useRef(open);
    latestOpen.current = open;
    const attach = (surface: HTMLElement) => {
        const lease = current.current;
        if (!lease) return () => undefined;
        return attachPresentationSurface(
            surface,
            lease,
            {
                current: () => current.current === lease,
                fail: () => {
                    dispose();
                    setNativeSheet(false);
                    setPresentation(null);
                },
                detach: () => {
                    if (!latestOpen.current) {
                        dispose();
                        setPresentation(undefined);
                    }
                },
            },
            () => (nativeSheet ? latestSheet.current : undefined),
        );
    };
    if (presentation === undefined) return null;
    return (
        <DocumentContext value={presentation?.document ?? parent}>
            <NativeSheetContext
                value={{
                    active: nativeSheet,
                    closing: nativeSheet && !open && Boolean(presentation),
                }}
            >
                <SurfaceContext value={presentation ? attach : undefined}>
                    <NativeGlassScopeContext
                        value={presentation ? `${scope}${presentation.id}-` : scope}
                    >
                        {children}
                    </NativeGlassScopeContext>
                </SurfaceContext>
            </NativeSheetContext>
        </DocumentContext>
    );
}

export function useNativePresentationSurface(ref: RefObject<HTMLElement | null>, open = true) {
    const attach = useContext(SurfaceContext);
    const latest = useRef(attach);
    latest.current = attach;
    useLayoutEffect(
        () => (open && ref.current ? latest.current?.(ref.current) : undefined),
        [ref, open],
    );
}
