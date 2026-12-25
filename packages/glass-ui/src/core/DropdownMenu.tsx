import {
    type Dispatch,
    type KeyboardEvent,
    type ReactNode,
    type RefObject,
    type SetStateAction,
    useCallback,
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {useHoverDisclosure} from '../lib/useHoverDisclosure';
import {useHoverBoundaryClose} from '../lib/useHoverBoundaryClose';
import {Menu, Popup} from './overlays';
import {Icon} from './primitives';
import {type IconSource, iconSymbol} from '../lib/icons';
import type {MenuItemTheme} from './menu';
import {NativePickerSource} from '../native/NativePickerSource';
import {useNativePickerSource} from '../native/useNativePickerSource';
import {useNativeGlassControl} from '../native/useNativeGlassControl';
import {restoreControlFocus} from '../native/restoreControlFocus';
import {t} from '../intl';
import {type Sheet, presentSheet} from '@duckbugio/glass-native';
import {usePresentationDocument} from '../native/NativePresentation';
import {useNativeSheetSupport} from '../lib/useNativeSheetSupport';
import {FilterSheet, useFilterSheet} from '../filters/FilterSheet/FilterSheet';
import {prepareNativeRowMenu, readMenuActionArtwork} from './nativeDropdownMenu';

/** An item of `DropdownMenu` (public as `MenuItem`). */
export type DropdownMenuItem = {
    /** Keep an action's identity when items are added, removed, or reordered. */
    id?: string;
    type?: 'separator';
    action?: () => void;
    text?: ReactNode;
    /** The item's icon; the native menu draws its SF Symbol. */
    icon?: IconSource;
    /** Rich leading content in place of `icon` (the native menu reads it by `nativeIconSelector`). */
    iconStart?: ReactNode;
    nativeIconSelector?: string;
    disabled?: boolean;
    /** A second line, such as why the action is unavailable. */
    description?: string;
    theme?: MenuItemTheme;
};

const DropdownItems = ({
    items,
    onClose,
    beforeAction,
}: {
    items: DropdownMenuItem[];
    onClose: () => void;
    beforeAction?: () => void;
}) => (
    <>
        {items.map((item, index) =>
            item.type === 'separator' ? (
                <div key={item.id ?? index} role="separator" className="dg-menu__separator" />
            ) : (
                <Menu.Item
                    key={item.id ?? index}
                    disabled={item.disabled}
                    theme={item.theme}
                    onClick={() => {
                        beforeAction?.();
                        item.action?.();
                        onClose();
                    }}
                >
                    {item.iconStart ?? (item.icon ? <Icon data={item.icon} size={16} /> : null)}
                    {item.description ? (
                        <span className="dg-menu__text">
                            <span>{item.text}</span>
                            <small className="dg-menu__description" data-native-picker-subtitle>
                                {item.description}
                            </small>
                        </span>
                    ) : (
                        <span>{item.text}</span>
                    )}
                </Menu.Item>
            ),
        )}
    </>
);

/** The native switcher of a menu; it draws the SF Symbol of `icon` (an ellipsis by default), no chevron when `disclosure` is false. */
type NativeTrigger = {
    label: string;
    icon?: IconSource;
    text?: string;
    disabled?: boolean;
    disclosure?: boolean;
};

const useNativeDropdown = (activate: () => void, asSheet: boolean, trigger?: NativeTrigger) => {
    const ref = useRef<HTMLSpanElement>(null);
    const [fallbackDescriptor, setDescriptor] = useState({
        label: t('common.actions'),
        text: '',
        disabled: false,
    });
    const descriptor: NativeTrigger = trigger ?? fallbackDescriptor;
    const source = useNativePickerSource(descriptor.label, false, undefined, !asSheet);
    useLayoutEffect(() => {
        const root = ref.current;
        if (trigger || !root || (!asSheet && !source.eligible)) return undefined;
        const read = () => {
            const button = root.querySelector('button');
            const text = root.textContent?.trim() ?? '';
            const label =
                [text, button?.getAttribute('aria-label'), button?.title].find(Boolean) ??
                t('common.actions');
            const next = {label, text, disabled: button?.disabled ?? false};
            setDescriptor((current) =>
                JSON.stringify(current) === JSON.stringify(next) ? current : next,
            );
        };
        const observer = new MutationObserver(read);
        observer.observe(root, {
            attributes: true,
            subtree: true,
            characterData: true,
            childList: true,
        });
        read();
        return () => observer.disconnect();
    }, [asSheet, source.eligible, trigger]);
    const native = useNativeGlassControl(ref, {
        filterRail: Boolean(trigger) && asSheet,
        label: descriptor.label,
        symbol: iconSymbol(trigger?.icon, descriptor.text ? '' : 'ellipsis'),
        compact: !descriptor.text,
        disclosure: descriptor.disclosure ?? Boolean(descriptor.text),
        disabled: descriptor.disabled,
        onActivate: activate,
        picker: source.picker
            ? {...source.picker, searchable: false, dismissOnAction: true}
            : undefined,
        onPickerChange: source.onPickerChange,
        onPickerQuery: source.onPickerQuery,
        onPickerOpenChange: source.onPickerOpenChange,
    });
    return {ref, native, source, label: descriptor.label};
};

/**
 * A menu whose switcher cannot be a native button (a row's actions inside scrolling content)
 * opens as the system menu anchored to it. Menus with rich item content keep the web
 * popup, as does a shell without native sheets.
 */
export type PrepareDropdownMenuGesture = (
    anchor: NonNullable<Sheet['anchor']>,
    previewSource?: HTMLElement,
) => () => void;

const useNativeMenuSheet = (
    items: DropdownMenuItem[],
    anchorRef: RefObject<HTMLElement | null>,
    enabled: boolean,
    fallback: () => void,
    menuGestureRef?: RefObject<PrepareDropdownMenuGesture | null>,
) => {
    const presentationDocument = usePresentationDocument();
    const supported = useNativeSheetSupport(enabled);
    const entries = useMemo(() => {
        // A separator starts the next group; the native menu draws groups as sections.
        let group = 0;
        const actions = items.flatMap((item) => {
            if (item.type !== 'separator') return [{...item, group}];
            group += 1;
            return [];
        });
        const labelled = actions.flatMap((item) =>
            typeof item.text === 'string' ? [{...item, text: item.text}] : [],
        );
        return labelled.length === actions.length && labelled.length > 0 ? labelled : null;
    }, [items]);
    const sheet =
        supported && entries
            ? ({
                  // The system menu at its button on every width: an iPad's action sheet
                  // would drop the icons and the groups.
                  style: 'menu',
                  actions: entries.map((item, index) => ({
                      id: String(index),
                      title: item.text,
                      symbol: iconSymbol(item.icon) || undefined,
                      destructive: item.theme === 'danger',
                      disabled: item.disabled,
                      subtitle: item.description,
                      group: item.group,
                  })),
                  cancelTitle: t('common.cancel'),
              } satisfies Sheet)
            : null;
    const choose = (id: string | null) => {
        if (id !== null) entries?.[Number(id)]?.action?.();
    };
    useImperativeHandle<PrepareDropdownMenuGesture | null, PrepareDropdownMenuGesture | null>(
        menuGestureRef,
        () =>
            sheet
                ? (anchor, previewSource) =>
                      prepareNativeRowMenu(
                          {...sheet, anchor},
                          entries ?? [],
                          choose,
                          anchorRef.current?.ownerDocument ?? presentationDocument,
                          previewSource,
                      )
                : null,
    );
    if (!sheet) return undefined;
    return async () => {
        const anchor = anchorRef.current;
        const artwork = readMenuActionArtwork(
            sheet.actions,
            entries ?? [],
            anchor?.closest<HTMLElement>('[data-row-actions]'),
        );
        const actions = (await artwork?.catch(() => sheet.actions)) ?? sheet.actions;
        presentSheet(
            {...sheet, actions, anchor: anchor?.getBoundingClientRect()},
            anchor?.ownerDocument ?? presentationDocument,
        )
            .then(choose)
            .catch(fallback);
    };
};

const useDropdownSwitcher = (
    open: boolean,
    setOpen: Dispatch<SetStateAction<boolean>>,
    openOnHover: boolean,
    present?: () => void,
) => {
    const pointerType = useRef('mouse');
    const props = useMemo(
        () => ({
            'aria-expanded': open,
            onClick: () => {
                if (present) present();
                else
                    setOpen((current) =>
                        openOnHover && pointerType.current === 'mouse' ? true : !current,
                    );
            },
            onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                if (present) present();
                else setOpen((current) => !current);
            },
        }),
        [open, setOpen, openOnHover, present],
    );
    return {
        props,
        onPointerDown: (event: {pointerType: string}) => {
            pointerType.current = event.pointerType;
        },
    };
};

type DropdownMenuProps = {
    nativeTrigger?: NativeTrigger;
    presentation?: 'actions' | 'filter';
    openOnHover?: boolean;
    closeOnMouseLeave?: boolean;
    menuGestureRef?: RefObject<PrepareDropdownMenuGesture | null>;
    items: DropdownMenuItem[];
    switcher?: ReactNode;
    renderSwitcher?: (props: {
        onClick: () => void;
        'aria-expanded': boolean;
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    }) => ReactNode;
    size?: string;
    popupProps?: {className?: string};
};

const DropdownLayer = ({
    asSheet,
    open,
    size,
    items,
    close,
    anchorRef,
    setOpen,
    label,
    nativeActive,
    className,
    boundaryId,
    hoverProps,
}: {
    asSheet: boolean;
    open: boolean;
    size?: string;
    items: DropdownMenuItem[];
    close: () => void;
    anchorRef: RefObject<HTMLSpanElement | null>;
    setOpen: (open: boolean) => void;
    label: string;
    nativeActive: boolean;
    className?: string;
    boundaryId?: string;
    hoverProps: Partial<ReturnType<typeof useHoverDisclosure>['hoverProps']>;
}) => {
    if (asSheet) {
        return (
            <FilterSheet open={open} title={label} onClose={close}>
                <Menu size={size}>
                    <DropdownItems items={items} onClose={close} />
                </Menu>
            </FilterSheet>
        );
    }
    return (
        <Popup
            open={open && !nativeActive}
            anchorRef={anchorRef}
            placement="bottom-end"
            onOpenChange={setOpen}
            className={className}
            interactionBoundaryId={boundaryId}
        >
            <div {...hoverProps}>
                <Menu size={size} data-hover-boundary-id={boundaryId}>
                    <DropdownItems
                        items={items}
                        onClose={close}
                        beforeAction={() =>
                            restoreControlFocus(anchorRef.current?.querySelector('button'))
                        }
                    />
                </Menu>
            </div>
        </Popup>
    );
};

const useDropdownSheet = (
    presentation: DropdownMenuProps['presentation'],
    isContextMenu: boolean,
) => {
    return useFilterSheet() && presentation !== 'actions' && !isContextMenu;
};

export const DropdownMenu = ({
    items,
    switcher,
    renderSwitcher,
    size,
    popupProps,
    openOnHover = false,
    closeOnMouseLeave = false,
    menuGestureRef,
    presentation = 'filter',
    nativeTrigger,
}: DropdownMenuProps) => {
    const [open, setOpen] = useState(false);
    const boundaryId = useId();
    const anchorRef = useRef<HTMLSpanElement>(null);
    const asSheet = useDropdownSheet(presentation, Boolean(menuGestureRef));
    const nativeDropdown = useNativeDropdown(
        () => setOpen((current) => !current),
        asSheet,
        nativeTrigger,
    );
    const sheet = useNativeMenuSheet(
        items,
        anchorRef,
        !asSheet && !nativeDropdown.source.eligible,
        () => setOpen(true),
        menuGestureRef,
    );
    const switcherState = useDropdownSwitcher(open, setOpen, openOnHover && !asSheet, sheet);
    const {hoverProps} = useHoverDisclosure(open, setOpen);
    const close = useCallback(() => setOpen(false), []);
    const nativeActive = !asSheet && Boolean(nativeDropdown.native['data-native-glass-active']);
    useEffect(() => {
        if (nativeActive) setOpen(false);
    }, [nativeActive]);
    const hoverBoundary = closeOnMouseLeave && !asSheet ? boundaryId : undefined;
    const activeHoverProps = openOnHover && !nativeActive && !asSheet ? hoverProps : {};
    useHoverBoundaryClose(open, hoverBoundary, close);
    return (
        <span
            className="dg-dropdown"
            ref={anchorRef}
            data-hover-boundary-id={hoverBoundary}
            onPointerDown={switcherState.onPointerDown}
            {...activeHoverProps}
        >
            <span
                ref={nativeDropdown.ref}
                {...nativeDropdown.native}
                style={{display: 'inline-flex'}}
            >
                {renderSwitcher ? (
                    renderSwitcher(switcherState.props)
                ) : (
                    <span {...switcherState.props}>{switcher}</span>
                )}
            </span>
            <NativePickerSource source={nativeDropdown.source}>
                <DropdownItems items={items} onClose={close} />
            </NativePickerSource>
            <DropdownLayer
                {...{asSheet, open, size, items, close, anchorRef, setOpen}}
                label={nativeDropdown.label}
                nativeActive={nativeActive}
                className={popupProps?.className}
                boundaryId={hoverBoundary}
                hoverProps={activeHoverProps}
            />
        </span>
    );
};
