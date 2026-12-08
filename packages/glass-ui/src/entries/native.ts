// @duckbug/glass-ui/native: native-glass hooks, for kit authors and rare app needs.
export {useNativeGlassSurface} from '../native/useNativeGlassSurface';
export {useNativeGlassControl} from '../native/useNativeGlassControl';
export {useNativeGlassActive} from '../native/useNativeGlassActive';
export {useNativeGlassId} from '../native/useNativeGlassId';
export {useNativeGlassNavigate} from '../native/useNativeGlassNavigate';
export {useNativeTabBarLayout} from '../native/useNativeTabBarLayout';
export {useNativePickerSource} from '../native/useNativePickerSource';
export {NativeGlassNavigation, type NativeGlassNavItem} from '../native/NativeGlassNavigation';
export {NativeGlassAction} from '../native/NativeGlassAction';
export {
    NativeGlassHeaderSlotContext,
    NativeGlassPassiveContext,
    NativeGlassScopeContext,
    NativeGlassScrollContent,
    NativeGlassScrollContext,
} from '../native/NativeGlassScrollContent';
export {NativePickerSource} from '../native/NativePickerSource';
export * from '../native/nativePickerModel';
export * from '../native/nativeSemanticSurface';
export {paintNativeAvatar} from '../native/nativeAvatarArtwork';
export * from '../native/nativeControlArtwork';
export * from '../native/nativePickerArtwork';
export {nativeTooltipTitle} from '../native/nativeTooltipTitle';
export {restoreControlFocus} from '../native/restoreControlFocus';
export {
    NativePresentation,
    useNativePresentationSurface,
    useNativeSheet,
    usePresentationDocument,
    useTopPresentationDocument,
} from '../native/NativePresentation';
export {
    nativePresentationRegions,
    observePresentationRegions,
} from '../native/nativePresentationRegions';
// Shell-internal pieces: `glass-shell` drives the Back swipe and the menu reveal with the kit's
// overlay stack and surface motion, so both share one stack and one frame clock with the kit.
export {
    beginOverlayPresentation,
    hasModalOverlay,
    hasPendingOverlay,
    isTopOverlaySurface,
    subscribeOverlayDepth,
    useOverlayLayer,
} from '../core/useOverlayLayer';
export {
    type SurfaceDriver,
    createSurfaceDriver,
    createVelocityTracker,
    prefersReducedMotion,
} from '../lib/motion/surfaceMotion';
