// @duckbugio/glass-ui: primitives, controls, overlays, menus, lists and states.
import '../styles/index.scss';

export * from '../core';
export {ActionIsland} from '../core/ActionIsland';
export {AppIcon, type AppIconName} from '../core/AppIcon';
export {type ButtonProps, getButtonSize} from '../core/Button';
export {NativeTextInput} from '../core/NativeTextInput';
export {Avatar, AvatarImageProvider, AvatarMark, AvatarStack} from '../components/Avatar';
export type {
    AvatarKind,
    AvatarMarkState,
    AvatarProps,
    AvatarStackItem,
    UseAvatarImage,
} from '../components/Avatar';
export {CompactTags} from '../components/CompactTags/CompactTags';
export * from '../components/CopyInput';
export {CopyTextButton} from '../components/CopyTextButton/CopyTextButton';
export {DebouncedTextInput} from '../components/DebouncedTextInput';
export {DiscreteSlider} from '../components/DiscreteSlider';
export {DragHandleIcon} from '../components/DragHandleIcon';
export * from '../components/FieldHelp';
export {FloatingTooltip, type FloatingTooltipProps} from '../components/FloatingTooltip';
export {InputWithClear} from '../components/InputWithClear';
export * from '../components/OutlineGlowField';
export {Pressable} from '../components/Pressable';
export {RangeSlider} from '../components/RangeSlider';
export * from '../components/RequiredMark';
export {ShortcutHint, getAriaKeyShortcut, getShortcutLabel} from '../components/ShortcutHint';
export {EnabledIndicator, StatusDot} from '../components/StatusDot';
export {TextAreaWithClear} from '../components/TextAreaWithClear';
export {
    type GlassIconComponent,
    type IconSource,
    SvgIcon,
    type SvgIconProps,
    glassIconOf,
    iconComponent,
    iconSymbol,
    isGlassIcon,
} from '../lib/icons';
export {isElement, isHTMLElement, isHTMLTag, isNode, isSvg} from '../lib/dom/guards';
export {copyToClipboard} from '../lib/clipboard';
export {share, type ShareOptions, type ShareResult} from '../lib/share';
export {useDebouncedValue} from '../lib/useDebouncedValue';
export {useMediaQuery} from '../lib/useMediaQuery';
export {
    COMPACT_MAX_WIDTH_PX,
    PHONE_MAX_WIDTH_PX,
    getCompactMediaQuery,
} from '../layout/breakpoints';
export {
    type LayoutMedia,
    LayoutMediaProvider,
    useLayoutMedia,
    useOptionalLayoutMedia,
} from '../layout/layoutMediaContext';
export {useTabletLayout} from '../layout/useTabletLayout';
export {useCompactViewport} from '../layout/useCompactViewport';
export {ConfirmDialog, type ConfirmDialogProps} from '../components/ConfirmDialog/ConfirmDialog';
export {DialogPrompt, type DialogPromptProps} from '../components/DialogPrompt/DialogPrompt';
export {
    ConfirmDeleteModal,
    type ConfirmDeleteModalProps,
} from '../components/ConfirmDeleteModal/ConfirmDeleteModal';
export * from '../components/SheetSection';
export {SheetFooter} from '../components/SheetFooter/SheetFooter';
export {
    type LinkOptions,
    type LinkProps,
    type Navigation,
    type NavigateOptions,
    NavigationProvider,
    createNavigation,
    useLinkProps,
    useNavigation,
} from '../navigation/NavigationContext';
export {shouldHandleSpaLinkNavigation} from '../navigation/shouldHandleSpaLinkNavigation';
export {default as TableSelection} from '../components/RecordTable/TableSelection';
export {default as CardTable} from '../components/RecordTable/Table';
export {RecordItem, RecordList, RecordListSkeleton} from '../components/RecordTable/RecordList';
export {RecordTableSkeleton} from '../components/RecordTable/RecordTableSkeleton';
export {TableBody} from '../core/TableBody';
export {useTableSelection} from '../core/useTableSelection';
export * from '../components/ItemCard';
export {RowActionsMenu} from '../components/RowActionsMenu';
export {
    InfiniteListFooter,
    ListPaginationButton,
    ListPaginationLoading,
} from '../components/InfiniteListFooter';
export {
    type PullRefreshIndicator,
    PullRefreshIndicatorContext,
    type PullRefreshState,
    PullToRefresh,
    type RefreshList,
    usePullToRefresh,
} from '../components/PullToRefresh';
export * from '../components/PaginationWithControls';
export {type StatusCard, StatusCards} from '../components/StatusCards';
export {
    SummaryCard,
    type SummaryCardProps,
    type SummaryLine,
    type SummaryTone,
} from '../components/SummaryCard';
export {SideMenuButton} from '../components/SideMenuButton';
export {ChoiceItem, type ChoiceItemProps} from '../components/ChoiceItem';
export {EmptyState} from '../components/EmptyState';
export {EmptyStateIconContext} from '../components/EmptyState/emptyStateIconContext';
export {useListboxKeyboard} from '../lib/useListboxKeyboard';
export {FeatureState, type FeatureStateTone} from '../components/FeatureState';
export {DataFetchError, LOAD_TIMEOUT_MS, useLoadTimedOut} from '../components/DataFetchError';
export {ErrorBoundary} from '../components/ErrorBoundary/ErrorBoundary';
export {RouteErrorPage, type RouteErrorPageProps} from '../components/RouteErrorPage';
export {
    AppStartupBoundary,
    type AppStartupBoundaryProps,
    useAppStarting,
} from '../components/AppStartupBoundary/AppStartupBoundary';
export {getErrorMessage} from '../lib/errors/getErrorMessage';
export {isChunkLoadError} from '../lib/errors/isChunkLoadError';
export {TOOLTIP_OPEN_DELAY} from '../lib/tooltipDelay';
export {spaLinkClickHandler} from '../navigation/spaLinkClickHandler';
export {HOVER_DISCLOSURE_CLOSE_DELAY_MS, useHoverDisclosure} from '../lib/useHoverDisclosure';
export {useHoverBoundaryClose} from '../lib/useHoverBoundaryClose';
export {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
export {useNativeGlassSupport} from '../lib/useNativeGlassSupport';
export {isOverlayTriggerBlocked} from '../core/useOverlayLayer';
export {useRowLongPress} from '../components/RowActionsMenu/useRowLongPress';
export {getAvatarStyleByInitials, getInitials} from '../lib/avatar/getInitials';
export {scrollEdges, useScrollEdges} from '../lib/useScrollEdges';
export {type ScrollRevealOptions, useScrollReveal} from '../lib/useScrollReveal';
export {useKeepScreenAwake} from '../lib/useKeepScreenAwake';
