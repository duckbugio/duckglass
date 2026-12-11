// @duckbugio/glass-ui/internal: the pieces `glass-shell` draws the chrome from. Not for apps: the
// names, shapes and behaviour may change in any release without a codemod.
export {MobileHeaderProviders} from '../layout/mobileHeaderProviders';
export {type MobileHeaderLead, useActiveMobileHeaderLead} from '../layout/headerLeadContext';
export {type MobileHeaderAction, useActiveMobileHeaderAction} from '../layout/headerActionContext';
export {
    type MobileHeaderTitleAction,
    useActiveMobileHeaderTitle,
} from '../layout/mobileHeaderTitleContext';
export {
    type MobileHeaderPageTitle,
    useActiveMobileHeaderPageTitle,
} from '../layout/mobileHeaderPageTitleContext';
export {type MobileHeaderSlot, useActiveMobileHeaderSlot} from '../layout/mobileHeaderSlotContext';
export {
    MobileSearchDockTarget,
    MobileToolbarProvider,
    MobileToolbarScopeContext,
    MobileToolbarTarget,
    SideBarToolbarTarget,
    useMobileNativeHeader,
    useMobileSearchDocked,
    useMobileToolbarScope,
} from '../layout/toolbarContext';
export {
    BackUnderlayChromeContext,
    type BackUnderlayScreen,
    useBackUnderlayChrome,
} from '../layout/backUnderlayChrome';
export {BackUnderlay} from '../page/BackUnderlay';
export {WindowTitlebar} from '../page/WindowTitlebar';
// The Back swipe and the menu reveal run on the kit's overlay stack and surface motion, so they
// share one stack and one frame clock with the kit.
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
// Back and the title of a desktop screen below its section's root, drawn by the page's toolbar.
export {type PageLead, PageLeadContext} from '../layout/pageLeadContext';
// An app's own search control on the native glass (DuckBug's observability filter): the kit's
// revision counter for the native field and the outside-tap dismissal of open overlays.
export {createNativeSearchRevision} from '../page/SearchField/nativeSearchRevision';
export {dismissNativeOutsideOverlays} from '../core/useOverlayLayer';
