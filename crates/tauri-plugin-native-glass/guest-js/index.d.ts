export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface NavigationItem {
    id: string;
    title: string;
    tooltip?: string;
    /** Keep the accessible title while showing only the icon and optional badge. */
    hideTitle?: boolean;
    symbol: string;
    /** Bounded local PNG, rendered as a native template icon. */
    image?: string;
    /** Preserve original colors for avatars; monochrome icons are templates by default. */
    imageTemplate?: boolean;
    /** Immutable local template batch; 2–24 PNGs, at most 256 KiB total, 100–600ms. */
    animation?: {frames: string[]; duration: number};
    badge?: number;
    badgeText?: string;
    /** Passive corner status dots on buttons; at most one of each kind. */
    indicators?: ('attention' | 'accent')[];
    disabled?: boolean;
    selected?: boolean;
    disclosure?: boolean;
    prominent?: boolean;
    titleAlignment?: 'leading' | 'center';
    iconSize?: number;
    fontSize?: number;
    fontWeight?: number;
    placement?: 'leading' | 'trailing';
    /** Adjacent related header actions share one material while retaining separate targets. */
    glassGroup?: string;
    picker?: Picker;
    /** The multiline field of a `textArea` surface; offsets count UTF-16 units. */
    textArea?: TextAreaModel;
    search?: {
        value: string;
        revision?: number;
        placeholder?: string;
        cancelLabel?: string;
        maxLength?: number;
    };
}
export interface PickerItem {
    destructive?: boolean;
    /** Tint a monochrome PNG with the native row foreground; media keeps original colors by default. */
    imageTemplate?: boolean;
    /** A noninteractive native divider before this option; omitted before the first visible option. */
    separatorBefore?: boolean;
    /** Local PNG data URL, at most 128 KiB and 256×256 pixels; displayed at 24 pt. */
    image?: string;
    selectionMode?: 'single' | 'multiple' | 'toggle' | 'action';
    id: string;
    title: string;
    /** A second line under the title, such as why the action is unavailable. */
    subtitle?: string;
    group?: string;
    selected?: boolean;
    disabled?: boolean;
}
export interface Picker {
    /** Close after action rows; false by default so loading/footer actions retain the picker. */
    dismissOnAction?: boolean;
    title: string;
    multiple: boolean;
    searchable?: boolean;
    query?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    loading?: boolean;
    /** A long or multiple-choice list: a sheet on a compact iPhone width, a popover elsewhere. */
    sheet?: boolean;
    items: PickerItem[];
}
export interface InputTarget {
    generation?: number;
    surfaceId: string;
    itemId: string;
}
export type PickerChange = InputTarget & {optionId: string; selected: boolean};
export type PickerQuery = InputTarget & {query: string};
export type PickerOpenChange = InputTarget & {open: boolean};
export type SearchChange = InputTarget & {value: string; revision: number; submitted?: boolean};
export type SearchFocusChange = InputTarget & {focused: boolean};
/** Words being dictated: drawn dimmed at an offset, never part of the value. */
export interface TextGhost {
    text: string;
    at: number;
    /** The words are being finished: they pulse. */
    pulsing?: boolean;
}
export interface TextAreaModel {
    value: string;
    /** Echo a native edit's `revision` with its value; a newer one replaces the text. */
    revision: number;
    placeholder?: string;
    /** The height of one line, and the height past which the text scrolls, in CSS pixels. */
    minHeight: number;
    maxHeight: number;
    /** Where the caret goes when this value replaces the text; it stays put without one. */
    caret?: number;
    /**
     * SF Symbol at the trailing end. Touches there pass through the field to the page's own
     * control under it, so a hold or a drag keeps its web gesture.
     */
    accessorySymbol?: string;
    ghost?: TextGhost;
    /** Offer Paste for images; they arrive in `onTextPaste`. */
    acceptsFiles?: boolean;
    /** Out of sight and reach, still editing: the keyboard stays up. */
    concealed?: boolean;
}
export type TextChange = InputTarget & {value: string; revision: number; start: number};
export type TextSelection = InputTarget & {start: number; end: number};
export type TextFocusChange = InputTarget & {focused: boolean};
/** The field's own height for its text: native has grown to it already. */
export type TextHeight = InputTarget & {height: number};
/** Pasted images, base64 encoded. */
export type TextPaste = InputTarget & {files: {type: string; data: string}[]};
export type EdgeSwipe = InputTarget & {
    type: 'edgeSwipe';
    epoch: string;
    gestureId: string;
    phase: 'began' | 'changed' | 'ended' | 'cancelled';
    x: number;
    y: number;
    time: number;
};
/** The person moves a surface that opted in with `data-native-drag-epoch` on its anchor. */
export type Drag = Omit<EdgeSwipe, 'type'> & {type: 'drag'};
export type InputEvent =
    | EdgeSwipe
    | Drag
    | (PickerChange & {type: 'pickerChange'})
    | (PickerQuery & {type: 'pickerQuery'})
    | (PickerOpenChange & {type: 'pickerOpenChange'})
    | (SearchChange & {type: 'searchChange'})
    | (SearchFocusChange & {type: 'searchFocusChange'})
    | (TextChange & {type: 'textChange'})
    | (TextSelection & {type: 'textSelection'})
    | (TextFocusChange & {type: 'textFocusChange'})
    | (TextHeight & {type: 'textHeight'})
    | (TextPaste & {type: 'textPaste'})
    | (InputTarget & {type: 'textGhostPress'});
export interface NativeItem extends NavigationItem {
    frame?: Rect;
}
export interface Header {
    title: string;
    /** Header control size in CSS pixels. Defaults to 44. */
    controlSize?: number;
    /** Leading inset for expanded header search in CSS pixels. */
    searchLeadingInset?: number;
    subtitle?: string;
    subtitleSymbol?: string;
    titleActionId?: string;
    titleAccessibilityLabel?: string;
    titleDisclosure?: boolean;
    /** A tab's first screen: the title is large and leads the bar. */
    titleLarge?: boolean;
    /** How the title arrives: from the trailing edge on a push, from the leading one on Back. */
    motion?: 'push' | 'pop';
}
export interface Navigation {
    /** Live presentation document containing this surface; omitted for the main webview. */
    presentationId?: string;
    /** Explicit leading-control opt-in to the iOS edge navigation adapter. */
    edgeSwipeEpoch?: string;
    /** Opt-in to moving this surface by a pan from any point (`data-native-drag-epoch`). */
    dragEpoch?: string;
    generation?: number;
    id: string;
    presentation?:
        | 'buttons'
        | 'tabBar'
        | 'search'
        | 'textInput'
        | 'textArea'
        | 'header'
        | 'filterRail'
        | 'segmented';
    frame: Rect;
    viewport: Rect;
    items: NativeItem[];
    header?: Header;
    selectedId?: string;
    /** Selected tab or filter rail tint as a packed 24-bit sRGB color. */
    selectedTint?: number;
    /** App accent (see setTint) as a packed 24-bit sRGB color. */
    tint?: number;
    compact?: boolean;
    /** Shrink the native iOS tab bar without changing its reserved layout inset. */
    minimized?: boolean;
    /** CSS pixels the iOS tab bar leaves free at its trailing edge, e.g. for a docked search. */
    trailingInset?: number;
    /** Resting horizontal content inset of a phone filter rail, in CSS pixels. */
    filterRailInset?: number;
    /** From the control's bottom edge to a raised keyboard (`data-native-keyboard-gap`). */
    keyboardGap?: number;
    /** Keep an editing search in the navigation header. */
    searchInHeader?: boolean;
    /** Preserve system appearance while passing background input through to the webview. */
    interactive?: boolean;
    /** Under a web sheet's dim: the controls stay, dimmed with the page behind them. */
    dimmed?: boolean;
    /** Progress of a dim driven by the host's animation, from 0 to 1. */
    dimProgress?: number;
    /** How far a `data-native-fade` page has let its controls go, from 0 to 1. */
    fade?: number;
    /** Accumulated CSS translation; iOS tab bars use a full-webview native host. */
    translation?: {x: number; y: number};
    /** Viewport rectangle of the enclosing `data-native-clip` region the host is masked to. */
    clip?: Rect;
    visible?: boolean;
    dark?: boolean;
    /** Monotonic order shared with movements; assigned automatically when omitted. */
    sequence?: number;
}
/** A pure translation of an applied surface of the same generation. */
export interface Movement {
    presentationId?: string;
    id: string;
    generation: number;
    frame: Rect;
    viewport: Rect;
    translation?: {x: number; y: number};
    /** The current clip region mask; omitted once the surface is out of every region. */
    clip?: Rect;
    dimProgress?: number;
    /** How far a `data-native-fade` page has let its controls go, from 0 to 1. */
    fade?: number;
    sequence?: number;
}
export interface Capabilities {
    available: boolean;
    liquidGlass: boolean;
    engine: 'liquid-glass' | 'material' | 'opaque' | 'unsupported';
    platform: string;
    reduceTransparency?: boolean;
    phone?: boolean;
    bottomInset?: number;
    /** The bridge accepts `moveNavigation` for pure translations. */
    moves?: boolean;
    header?: boolean;
    filterRail?: boolean;
    segmented?: boolean;
    textInput?: boolean;
    /** The bridge draws a multiline field (`presentation: 'textArea'`). */
    textArea?: boolean;
    /** The bridge presents system alerts and action sheets (`presentSheet`). */
    sheets?: boolean;
    /** The bridge takes a picture of the page (`capture`). */
    capture?: boolean;
    /** The bridge presents the system share sheet (`share`). */
    share?: boolean;
    /** The bridge presents the system date picker in a given locale (`pickDate`). */
    datePicker?: boolean;
    /** The bridge can host a same-origin live document above native controls. */
    presentations?: boolean;
    nativeSheets?: boolean;
}
export interface NavigationAction {
    generation?: number;
    surfaceId: string;
    itemId: string;
    modifiers?: {meta: boolean; control: boolean; shift: boolean; alt: boolean};
}
export function getCapabilities(): Promise<Capabilities>;
export interface Presentation {
    id: string;
    document: Document;
    show(): Promise<void>;
    update(options: {
        frame: Rect;
        radius: number;
        dark: boolean;
        material?: boolean;
        /** Independent scrim behind this presentation (0..1). */
        backdropOpacity?: number;
        sheet?: {
            mode: 'compact' | 'large';
            expandable: boolean;
            dismissible: boolean;
            controlled: boolean;
        };
        contentHeight?: number;
        visible?: boolean;
        /** Up to 64 additional child-document popup regions, in CSS pixels. */
        regions?: Array<{frame: Rect; radius: number}>;
    }): Promise<void>;
    close(): Promise<void>;
}
/** Prepare a retained, styled live document; mount its content before calling show(). */
export function acquirePresentation(options?: {
    sheet?: {
        mode: 'compact' | 'large';
        expandable: boolean;
        dismissible: boolean;
        controlled: boolean;
        /** iOS: over the whole screen, sheets included, with no system transition. */
        fullScreen?: boolean;
    };
}): Promise<Presentation>;
/**
 * Where the page of `document` is in the window: the originating page at the origin, a
 * presentation's page where it is (iOS); null when that is unknown.
 */
export function presentationFrame(
    document: Document,
): Promise<{x: number; y: number; width?: number; height?: number} | null>;
export function setNavigation(navigation: Navigation): Promise<Capabilities>;
export function moveNavigation(movement: Movement): Promise<void>;
/**
 * Index of a leading segment, fractional between two; null returns the mark to the selection.
 * On iOS the call also ties the mark to the native scroll that holds one page per segment.
 */
export function positionSegments(surfaceId: string, position: number | null): Promise<void>;
export interface SheetAction {
    id: string;
    title: string;
    /** SF Symbol shown beside a native menu action. */
    symbol?: string;
    /** Template PNG for an action that uses the app's artwork. */
    image?: string;
    destructive?: boolean;
    disabled?: boolean;
    /** An alert's default action, emphasized and bound to Return. */
    preferred?: boolean;
    /** A second line, such as why the action is unavailable. */
    subtitle?: string;
    /** Actions with the same group stand together; a menu separates groups. */
    group?: number;
}
export interface Sheet {
    /** `actionSheet` (default) uses alert buttons; `menu` shows icon actions. */
    style?: 'actionSheet' | 'alert' | 'menu';
    title?: string;
    message?: string;
    actions: SheetAction[];
    /** The system appends the cancel action with this title. */
    cancelTitle: string;
    /** The opening control's viewport rectangle in CSS pixels. */
    anchor?: Pick<Rect, 'x' | 'y' | 'width' | 'height'>;
    /** Internal correlation ID for a menu armed for the current touch. */
    gestureId?: number;
    /** Internal corners of the lifted source: top left, top right, bottom right, bottom left. */
    previewRadii?: number[];
}
/** Resolves after pending native updates in the given document, or across all documents if omitted. */
export function whenNativeIdle(ownerDocument?: Document): Promise<void>;
export function syncNavigationPresentation(): void;
/**
 * App accent for prominent native controls, counters and tab selection, and on iOS the tint of
 * every window (system sheets, pickers, menus, alerts, the caret): a six-digit hex color, with an
 * optional one for the dark appearance. Anything else clears it.
 */
export function setTint(color: string | undefined, dark?: string): void;
/** A computed CSS color (hex, rgb(), color(srgb …)) as a packed 24-bit sRGB integer. */
export function parseSrgb(value: string): number | undefined;
/** A JPEG (base64) of what the document's page shows now. */
export function capture(ownerDocument?: Document): Promise<string>;
/** A link for the system share sheet. */
export type ShareRequest = {
    /** An http(s) address. */
    url: string;
    title?: string;
    /** The control that asked, in viewport CSS pixels: the popover's anchor on iPad and macOS. */
    anchor?: {x: number; y: number; width: number; height: number};
};
/** Offers a link to the system share sheet; resolves with `'shared'` or `'cancelled'`. */
export function share(
    request: ShareRequest,
    ownerDocument?: Document,
): Promise<'shared' | 'cancelled'>;
/** A date field for the system date picker. */
export type DatePickRequest = {
    /** The field's day, `YYYY-MM-DD`; null opens on today. */
    value?: string | null;
    /** The app's BCP 47 locale (`ru`, `en-GB`): month names, order and the first weekday. */
    locale: string;
    /** The field's name for VoiceOver. */
    label?: string;
    /** The title of a button that empties the field; without it, no such button. */
    clearTitle?: string;
    /** The field, in viewport CSS pixels: the popover's anchor. */
    anchor?: {x: number; y: number; width: number; height: number};
};
export type DatePickResult =
    {type: 'picked'; value: string} | {type: 'cleared'} | {type: 'cancelled'};
/** Shows the system date picker in the app's locale; resolves when it closes. */
export function pickDate(
    request: DatePickRequest,
    ownerDocument?: Document,
): Promise<DatePickResult>;
/** Resolves with the chosen action's ID, or null when cancelled. */
export function presentSheet(sheet: Sheet, ownerDocument?: Document): Promise<string | null>;
/** Arms UIKit's long press for a visible source rectangle and returns a cancellation function. */
export function prepareMenuGesture(
    sheet: Sheet,
    onChoice: (id: string | null) => void,
    ownerDocument?: Document,
    /** The live row hidden only while UIKit presents its lifted snapshot. */
    previewSource?: HTMLElement,
): () => void;
/**
 * Name custom properties the host animates inline on ancestors of native anchors (a gesture's
 * progress). Like a transform, a change limited to them only moves surfaces: no artwork read.
 */
export function declareMotionProperties(...names: string[]): void;
export function removeNavigation(id: string): Promise<void>;
export function focusElement(id: string, ownerDocument?: Document): Promise<void>;
export function focusNavigationItem(surfaceId: string, itemId: string): Promise<void>;
export function openPicker(surfaceId: string, itemId: string): Promise<void>;
export function onInput(callback: (event: InputEvent) => void): Promise<() => void>;
export function onHover(
    callback: (event: {surfaceId: string; itemId: string; entered: boolean}) => void,
): Promise<() => void>;
/** The glass platter a floating iOS tab bar sets its items on, in CSS pixels. */
export interface TabPlatter {
    height: number;
    /** Gap between the platter's bottom edge and the webview's. */
    bottom: number;
    /** Resting horizontal bounds relative to the webview's leading edge. */
    left?: number;
    width?: number;
}
export function onLayout(
    callback: (layout: {
        surfaceId: string;
        bottomInset: number;
        platterHeight?: number;
        platterBottom?: number;
        platterLeft?: number;
        platterWidth?: number;
    }) => void,
): Promise<() => void>;
export function onAction(callback: (action: NavigationAction) => void): Promise<() => void>;
export interface MountOptions {
    id: string;
    presentation?:
        | 'buttons'
        | 'tabBar'
        | 'search'
        | 'textInput'
        | 'textArea'
        | 'header'
        | 'filterRail'
        | 'segmented';
    items: NavigationItem[];
    header?: Header;
    getItemImage?: (
        control: HTMLElement,
        item: NavigationItem,
    ) => string | undefined | Promise<string | undefined>;
    selectedId?: string;
    /**
     * CSS custom property of the tab bar or filter rail selection, read where the anchor stands:
     * any sRGB colour, `color-mix()` included. Native uses the app tint when it is unset or does
     * not resolve.
     */
    selectedTintToken?: string;
    compact?: boolean;
    minimized?: boolean;
    trailingInset?: number;
    blocked?: boolean;
    interactive?: boolean;
    /** A web sheet's dim lies over the controls; they stay visible and dim with the page. */
    dimmed?: boolean;
    /** Optional external viewport mask and dim progress, read on the layout or motion clock. */
    getPresentation?: (anchor: HTMLElement) => {clip?: Rect; dimProgress?: number};
    onAction: (action: NavigationAction) => void;
    onHover?: (entered: boolean) => void;
    onActiveChange?: (active: boolean) => void;
    onLayout?: (layout: {bottomInset: number; platter?: TabPlatter}) => void;
    onPickerChange?: (event: PickerChange) => void;
    onPickerQuery?: (event: PickerQuery) => void;
    onPickerOpenChange?: (event: PickerOpenChange) => void;
    onSearchChange?: (event: SearchChange) => void;
    onSearchFocusChange?: (event: SearchFocusChange) => void;
    onTextChange?: (event: TextChange) => void;
    onTextSelection?: (event: TextSelection) => void;
    onTextFocusChange?: (event: TextFocusChange) => void;
    onTextHeight?: (event: TextHeight) => void;
    onTextPaste?: (event: TextPaste) => void;
    /** A tap on the words being dictated. */
    onTextGhostPress?: (event: InputTarget) => void;
}
export interface NavigationController {
    update(options: MountOptions): void;
    dispose(): Promise<void>;
}
export function mountNavigation(anchor: HTMLElement, options: MountOptions): NavigationController;
