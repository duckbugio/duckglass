import {
    type RefObject,
    useContext,
    useLayoutEffect,
    useMemo,
    useRef,
    useSyncExternalStore,
} from 'react';
import {useNativeNavigation} from '@duckbugio/glass-native/react';
import type {
    MountOptions,
    NavigationAction,
    PickerOpenChange,
    SearchFocusChange,
} from '@duckbugio/glass-native';
import {readNativeControlArtwork} from './nativeControlArtwork';
import {NativeGlassPassiveContext, NativeGlassScrollContext} from './NativeGlassScrollContent';
import {isTauriShell} from '../platform/isTauriShell';
import {useAppStarting} from '../components/AppStartupBoundary/AppStartupBoundary';
import {useLiquidGlass} from '../appearance/index';
import {
    blocksNativeControl,
    cancelNativeFocusHandoff,
    dimsNativeControl,
    getNativeOverlayPresentation,
    getOverlayDepth,
    getOverlayRevision,
    obscuresNativeControl,
    releaseNativeOverlayActivity,
    setNativeOverlayActivity,
    subscribeOverlayDepth,
} from '../core/useOverlayLayer';

const subscribeInactive = () => () => {};
const inactiveSnapshot = () => 0;

/**
 * Overlay revisions reach every surface; only one whose policy changed is updated, so an
 * opening menu or modal does not make the unaffected controls rebuild their native model.
 */
function useNativeOverlayPolicy(
    anchor: RefObject<HTMLElement | null>,
    options: MountOptions,
    supported: boolean,
) {
    // Under the startup splash the page is hidden: its native controls wait for the reveal
    // instead of standing over the splash.
    const starting = useAppStarting();
    const revision = useSyncExternalStore(
        supported ? subscribeOverlayDepth : subscribeInactive,
        supported ? getOverlayRevision : inactiveSnapshot,
        inactiveSnapshot,
    );
    return useMemo(() => {
        const navigation = options.presentation === 'tabBar';
        const layered = supported && getOverlayDepth() > 0;
        const blocked =
            options.blocked === true ||
            starting ||
            (layered && obscuresNativeControl(anchor.current, navigation));
        return {
            blocked,
            interactive:
                options.interactive !== false &&
                (!layered || !blocksNativeControl(anchor.current, navigation)),
            // Under a half sheet's dim the glass stays, dimmed with the page behind it.
            dimmed: layered && !blocked && dimsNativeControl(anchor.current),
        };
    }, [options, revision, anchor, supported, starting]);
}

/** Native siblings cannot be covered by a web portal. Keep one shared overlay policy. */
export function useNativeGlassSurface(
    anchor: RefObject<HTMLElement | null>,
    options: MountOptions,
    enabled = true,
) {
    const liquidGlass = useLiquidGlass();
    const scrollingContent = useContext(NativeGlassScrollContext);
    const passive = useContext(NativeGlassPassiveContext);
    const token = useRef(Symbol('native-overlay-activity'));
    const acknowledged = useRef(false);
    const acceptsActivity = useRef(false);
    const supported = enabled && liquidGlass && !scrollingContent && isTauriShell();
    const policy = useNativeOverlayPolicy(anchor, options, supported);
    const {blocked, dimmed} = policy;
    const interactive = policy.interactive && !passive;
    const configuration = useMemo(
        () => ({
            ...options,
            getItemImage: options.getItemImage ?? readNativeControlArtwork,
            onAction: (event: NavigationAction) => {
                cancelNativeFocusHandoff();
                options.onAction?.(event);
            },
            onPickerOpenChange: (event: PickerOpenChange) => {
                setNativeOverlayActivity(
                    token.current,
                    anchor.current,
                    'picker',
                    event.open && acceptsActivity.current,
                );
                options.onPickerOpenChange?.(event);
            },
            onSearchFocusChange: (event: SearchFocusChange) => {
                setNativeOverlayActivity(
                    token.current,
                    anchor.current,
                    'search',
                    event.focused && acceptsActivity.current,
                );
                options.onSearchFocusChange?.(event);
            },
            blocked,
            interactive,
            dimmed,
            getPresentation: getNativeOverlayPresentation,
        }),
        [options, blocked, interactive, dimmed, anchor],
    );
    useLayoutEffect(() => {
        const lease = token.current;
        acceptsActivity.current = supported && !configuration.blocked && configuration.interactive;
        if (!acceptsActivity.current) releaseNativeOverlayActivity(lease);
        return () => {
            acceptsActivity.current = false;
            releaseNativeOverlayActivity(lease);
        };
    }, [supported, configuration.blocked, configuration.interactive]);
    const active = useNativeNavigation(anchor, configuration, supported);
    useLayoutEffect(() => {
        if (!supported) acknowledged.current = false;
        else if (active) acknowledged.current = true;
        const element = anchor.current;
        // Web portals cover native siblings through an inert, system-styled background mirror.
        element?.toggleAttribute(
            'data-native-glass-obscured',
            supported && configuration.blocked && acknowledged.current,
        );
        return () => element?.removeAttribute('data-native-glass-obscured');
    }, [active, supported, configuration.blocked, anchor]);
    return active;
}
