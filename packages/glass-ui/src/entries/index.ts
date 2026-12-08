// @duckbug/glass-ui: primitives, controls, overlays, menus, lists and states.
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
export {SvgIcon, iconComponent, type SvgIconProps} from '../lib/icons';
export {isElement, isHTMLElement, isHTMLTag, isNode, isSvg} from '../lib/dom/guards';
export {copyToClipboard} from '../lib/clipboard';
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
