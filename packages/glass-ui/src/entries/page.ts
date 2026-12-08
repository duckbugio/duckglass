// @duckbug/glass-ui/page: page frame, toolbar, search, header actions, detail sheet.
export {DetailSheet, type DetailSheetSize} from '../components/DetailSheet/DetailSheet';
export * from '../page/index';
export {RailResizeHandle} from '../page/RailResizeHandle';
export {SideIsland, SideIslandHeader, SideIslandSkeleton} from '../page/SideIsland';
export {ResizeHandle} from '../page/ResizeHandle';
export {BackLink} from '../page/PageHeader/BackLink';
export {SearchField, SearchFieldSkeleton} from '../page/SearchField';
export {useFindShortcut} from '../page/SearchField/useFindShortcut';
export {useNativeSearch} from '../page/SearchField/useNativeSearch';
export {CreateButton} from '../page/CreateButton';
export {ActionsMenu} from '../page/ActionsMenu';
export {SettingsButton} from '../page/SettingsButton';
export {HeaderActionGroup} from '../page/HeaderActionGroup';
export {HelpButton} from '../page/HelpButton/HelpButton';
export {HeaderActionButton} from '../page/HeaderActionButton';
export {
    NativeGlassScope,
    SCREEN_QUERY_KEYS,
    nativeGlassScope,
    useNativeChromeScope,
} from '../page/NativeGlassScope';
export {
    type OpenSettings,
    type SettingsLayer,
    SettingsLayerContext,
    SettingsOpenerContext,
} from '../layout/settingsLayerContext';
export {type MobileHeaderAction, useHeaderAction} from '../layout/headerActionContext';
export {useMobileHeaderPageTitle as useHeaderTitle} from '../layout/mobileHeaderPageTitleContext';
export {
    HeaderToolbarAction,
    MobileSearchDockTarget,
    MobileToolbarProvider,
    MobileToolbarScopeContext,
    MobileToolbarTarget,
    SideBarToolbarTarget,
    useMobileSearchDocked,
    useMobileNativeHeader,
    useMobileToolbarScope,
    useSideBarToolbarTarget,
} from '../layout/toolbarContext';
// Shell-internal pieces: the shell (`glass-shell`) draws the header, the Back underlay and the
// window titlebar from these.
export {MobileHeaderProviders} from '../layout/mobileHeaderProviders';
export {
    type MobileHeaderLead,
    useActiveMobileHeaderLead,
    useMobileHeaderLead,
} from '../layout/headerLeadContext';
export {useActiveMobileHeaderAction} from '../layout/headerActionContext';
export {
    type MobileHeaderTitleAction,
    useActiveMobileHeaderTitle,
} from '../layout/mobileHeaderTitleContext';
export {
    type MobileHeaderPageTitle,
    useActiveMobileHeaderPageTitle,
} from '../layout/mobileHeaderPageTitleContext';
export {
    type MobileHeaderSlot,
    useActiveMobileHeaderSlot,
    useMobileHeaderSlot,
} from '../layout/mobileHeaderSlotContext';
export {
    BackUnderlayChromeContext,
    type BackUnderlayScreen,
    useBackUnderlayChrome,
} from '../layout/backUnderlayChrome';
export {BackUnderlay} from '../page/BackUnderlay';
export {WindowTitlebar} from '../page/WindowTitlebar';
