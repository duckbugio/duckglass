import {type FC, type ReactNode, useEffect, useId, useRef, useState} from 'react';
import {useHoverDisclosure} from '../../lib/useHoverDisclosure';
import {Icon, Popup} from '../../core';
import {type IconSource, iconSymbol} from '../../lib/icons';
import {ChevronDown} from '../../lib/icons';
import './FilterMenu.scss';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {useNativePickerSource} from '../../native/useNativePickerSource';
import {NativePickerSource} from '../../native/NativePickerSource';
import {useMobileToolbarScope} from '../../layout/toolbarContext';
import {FilterSheet, useFilterControlSheet} from '../FilterSheet';

import {type FilterOption} from '../FilterOptionRow/FilterOptionRow';
export {type FilterOption} from '../FilterOptionRow/FilterOptionRow';

import {FilterMenuContent, type FilterMenuContentData} from './FilterMenuContent';

const FilterMenuWebLayer = ({
    asSheet,
    open,
    label,
    anchorRef,
    setOpen,
    focusOnOpen,
    hoverProps,
    boundaryId,
    radioName,
    content,
}: {
    asSheet: boolean;
    open: boolean;
    label: string;
    anchorRef: React.RefObject<HTMLElement | null>;
    setOpen: (open: boolean) => void;
    focusOnOpen: boolean;
    hoverProps: ReturnType<typeof useHoverDisclosure>['hoverProps'];
    boundaryId: string;
    radioName: string;
    content: FilterMenuContentData;
}) =>
    asSheet ? (
        <FilterSheet
            open={open}
            title={label}
            onClear={content.onClear}
            onClose={() => setOpen(false)}
        >
            <FilterMenuContent
                {...content}
                onClear={undefined}
                radioName={radioName}
                hoverProps={{}}
            />
        </FilterSheet>
    ) : (
        <Popup
            open={open}
            anchorRef={anchorRef}
            onOpenChange={setOpen}
            focusOnOpen={focusOnOpen}
            restoreFocus
            placement="bottom-start"
            className="dg-filter-menu-popup"
        >
            <FilterMenuContent
                {...content}
                radioName={radioName}
                hoverProps={hoverProps}
                boundaryId={boundaryId}
            />
        </Popup>
    );

const FilterMenuTrigger = ({
    summaryRef,
    native,
    open,
    triggerProps,
    icon,
    label,
    accessibleLabel,
    active,
    badge,
}: {
    summaryRef: React.RefObject<HTMLElement | null>;
    native: ReturnType<typeof useNativeGlassControl>;
    open: boolean;
    triggerProps: ReturnType<typeof useHoverDisclosure>['triggerProps'];
    icon: IconSource;
    label: string;
    accessibleLabel?: string;
    active: boolean;
    badge?: number;
}) => (
    <summary
        ref={summaryRef}
        {...native}
        data-ui-token-role="dg-control-material"
        data-filter-active={active || undefined}
        aria-expanded={open}
        aria-label={accessibleLabel}
        onClick={(event) => {
            event.preventDefault();
            triggerProps.onClick(event);
        }}
        onPointerDown={triggerProps.onPointerDown}
    >
        <i className="dg-filter-menu__icon" aria-hidden="true">
            <Icon data={icon} size={16} />
        </i>
        <span>{label}</span>
        {badge ? <b>{badge}</b> : null}
        <ChevronDown className="dg-filter-menu__chevron" size={14} />
    </summary>
);

type Props = {
    label: string;
    /** Replaces the label on the trigger, for example with a selected name. */
    triggerLabel?: string;
    className?: string;
    /** A query field above the options. */
    search?: ReactNode;
    icon: IconSource;
    /** Use the web popup for custom content the native picker cannot represent. */
    nativePicker?: boolean;
    value: string[];
    options: FilterOption[];
    onChange: (value: string[]) => void;
    /** Returns a multiple choice to its default; an empty selection unless given. */
    onClear?: () => void;
    onOpen?: () => void;
    emptyContent?: ReactNode;
    /** Options are still loading; needs no options or empty content to open. */
    loading?: boolean;
    footer?: ReactNode;
    selectionMode?: 'multiple' | 'single';
    activeCount?: number;
    hideCount?: boolean;
    /** `months`: a year and its months instead of a list (`FilterFacet.layout`). */
    layout?: 'list' | 'months';
};

const hasMenuContent = ({options, emptyContent, loading, footer}: Props) =>
    options.length > 0 || [emptyContent, loading, footer].some(Boolean);

type FilterTriggerState = {active: boolean; badge?: number};

const useFilterDisclosure = (props: Props & FilterTriggerState) => {
    const {
        label,
        triggerLabel = label,
        nativePicker: nativePickerProp = true,
        onOpen,
        selectionMode = 'multiple',
        active,
        badge,
    } = props;
    // The system picker lists rows only; a month grid opens the kit's own sheet.
    const nativePicker = nativePickerProp && props.layout !== 'months';
    const detailsRef = useRef<HTMLDetailsElement>(null);
    const mobile = useMobileToolbarScope();
    const summaryRef = useRef<HTMLElement>(null);
    const radioName = useId();
    const [open, setOpen] = useState(false);
    const asSheet = useFilterControlSheet();
    const pickerSource = useNativePickerSource(
        label,
        selectionMode === 'multiple',
        onOpen,
        nativePicker && !asSheet,
    );
    const boundaryId =
        detailsRef.current?.closest<HTMLElement>('[data-hover-boundary-id]')?.dataset
            .hoverBoundaryId ?? radioName;
    const {hoverProps, triggerProps, focusOnOpen, openFromActivation} = useHoverDisclosure(
        open,
        setOpen,
        {
            nativeAnchorRef: detailsRef,
            focusBoundaryId: boundaryId,
            hover: !asSheet,
        },
    );
    const native = useNativeGlassControl(summaryRef, {
        filterRail: true,
        label: triggerLabel,
        // The web icon replaces this placeholder.
        symbol: mobile ? '' : iconSymbol(props.icon, 'line.3.horizontal.decrease'),
        compact: false,
        disclosure: true,
        selected: active,
        badge,
        enabled: hasMenuContent(props),
        onActivate: openFromActivation,
        picker: nativePicker ? pickerSource.picker : undefined,
        onPickerChange: pickerSource.onPickerChange,
        onPickerQuery: pickerSource.onPickerQuery,
        onPickerOpenChange: pickerSource.onPickerOpenChange,
    });

    const nativeActive = Boolean(native['data-native-glass-active']) && nativePicker && !asSheet;
    useEffect(() => {
        if (nativeActive && open) setOpen(false);
        else if (open) onOpen?.();
    }, [open, onOpen, nativeActive]);

    return {
        detailsRef,
        summaryRef,
        radioName,
        asSheet,
        open,
        setOpen,
        pickerSource,
        boundaryId,
        hoverProps,
        triggerProps,
        focusOnOpen,
        native,
        nativeActive,
    };
};

const clearAction = ({selectionMode = 'multiple', onClear, onChange}: Props) =>
    selectionMode === 'multiple' ? (onClear ?? (() => onChange([]))) : undefined;

export const FilterMenu: FC<Props> = (props) => {
    const {
        label,
        icon,
        value,
        options,
        onChange,
        emptyContent,
        footer,
        selectionMode = 'multiple',
    } = props;
    const count = props.activeCount ?? value.filter(Boolean).length;
    const active = count > 0;
    const badge = active && selectionMode === 'multiple' && !props.hideCount ? count : undefined;
    const {
        detailsRef,
        summaryRef,
        radioName,
        asSheet,
        open,
        setOpen,
        pickerSource,
        boundaryId,
        hoverProps,
        triggerProps,
        focusOnOpen,
        native,
        nativeActive,
    } = useFilterDisclosure({...props, active, badge});
    const webOpen = open && !nativeActive;
    const content: FilterMenuContentData = {
        ...{options, value, selectionMode},
        search: props.search,
        onChange,
        onClose: () => setOpen(false),
        emptyContent,
        loading: props.loading,
        footer,
        onClear: active ? clearAction(props) : undefined,
        layout: props.layout,
    };
    if (!hasMenuContent(props)) return null;
    return (
        <details
            ref={detailsRef}
            className={['dg-filter-menu', props.className].filter(Boolean).join(' ')}
            data-selection-mode={selectionMode}
            open={open}
            {...(native['data-native-glass-active'] ? {} : hoverProps)}
        >
            <FilterMenuTrigger
                summaryRef={summaryRef}
                native={native}
                open={open}
                triggerProps={triggerProps}
                icon={icon}
                label={props.triggerLabel ?? label}
                accessibleLabel={props.triggerLabel && `${label}: ${props.triggerLabel}`}
                active={active}
                badge={badge}
            />
            <NativePickerSource source={pickerSource} label={label}>
                <FilterMenuContent {...content} radioName={`${radioName}-native`} hoverProps={{}} />
            </NativePickerSource>
            <FilterMenuWebLayer
                asSheet={asSheet}
                open={webOpen}
                label={label}
                anchorRef={summaryRef}
                setOpen={setOpen}
                focusOnOpen={focusOnOpen}
                hoverProps={hoverProps}
                boundaryId={boundaryId}
                radioName={radioName}
                content={content}
            />
        </details>
    );
};
