// @duckbugio/glass-shell: an app is a manifest and routes; the shell draws the chrome of every device.
export {
    type GlassApp,
    type GlassAppOptions,
    type GlassIntlOptions,
    type GlassTheme,
    applyAccent,
    createGlassApp,
} from './app/createGlassApp';
export {type GlassRootConfig, type GlassStartup, createGlassRoutes} from './app/GlassLayout';
export {SHELL_CANVAS_CLASS, canvasColors} from './app/canvas';
export {TONES, tokenCss, toneProperties} from './app/tones';
export {type DefinedManifest, defineManifest} from './manifest/define';
export {useCoveredLocation, useManifest, useScreen} from './app/context';
export type {
    AccountSlot,
    GlassManifest,
    IconAnimation,
    IconAnimationProps,
    NavGroup,
    SectionDef,
    SignedOut,
} from './manifest/types';
export {ACCOUNT_ID, type Screen} from './manifest/screen';
export {
    type GlassHandle,
    type GlassLayout,
    type GlassMatch,
    type GlassRouteHandle,
    type GlassRouteLayer,
    type GlassRouteObject,
    glassRoute,
} from './router/glassRoute';
export {
    type SheetDef,
    type SheetHandle,
    type SheetHeader,
    type SheetProps,
    defineSheet,
    useSheet,
    useSheetGuard,
    useSheetHeader,
} from './router/sheets';
export {
    type SearchParamsUpdate,
    type SpaLinkOptions,
    type SpaLinkProps,
    buildSearchParamsHref,
    isAppPath,
    useReturnTo,
    useSearchParamsHref,
    useSpaLinkProps,
} from './router/links';
export {useSettingsLayerNavigation} from './router/settingsLayer';
export {type LanguageSetting, languageName, useLanguage} from './app/language';
export {StandalonePage, type StandalonePageProps} from './chrome/StandalonePage';
export type {OverlayInsets, OverlayProps} from './chrome/Overlay';
/** For a page that draws its own Back underlay (`ownsBackUnderlay`): its push entrance. */
export {isScreenBehind, scrollBehind} from './chrome/screenStack';
export {enterOverBackUnderlay, navigationSettled} from './gestures/useInteractiveMobileBack';
