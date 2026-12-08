import {
    type ContextType,
    type ReactNode,
    type RefObject,
    useContext,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {countText, t} from '../../intl';
import {Icon} from '../../core';
import {FilterPopover, useFilterSheet} from '../FilterSheet';
import {Funnel, Xmark} from '../../lib/icons';
import {FloatingTooltip} from '../../components/FloatingTooltip';
import {useHoverDisclosure} from '../../lib/useHoverDisclosure';
import './Filters.scss';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {useNativePickerSource} from '../../native/useNativePickerSource';
import {NativePickerSource} from '../../native/NativePickerSource';
import {isTauriShell} from '../../platform/isTauriShell';
import {useTabletLayout} from '../../layout/useTabletLayout';
import {
    NativeSemanticSurfaceContext,
    createNativeSemanticSurface,
    useNativeSemanticSurface,
} from '../../native/nativeSemanticSurface';
import {useMobileToolbarScope} from '../../layout/toolbarContext';

const FilterOverflowTrigger = ({
    anchorRef,
    native,
    activeCount,
    label,
    open,
    triggerProps,
}: {
    anchorRef: React.RefObject<HTMLButtonElement | null>;
    native: ReturnType<typeof useNativeGlassControl>;
    activeCount: number;
    label: string;
    open: boolean;
    triggerProps: ReturnType<typeof useHoverDisclosure>['triggerProps'];
}) => (
    <button
        ref={anchorRef}
        {...native}
        type="button"
        className="dg-filter-bar__overflow-trigger"
        aria-label={activeCount ? countText('filters.allActive', activeCount) : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerDown={triggerProps.onPointerDown}
        onClick={triggerProps.onClick}
    >
        <Icon data={Funnel} size={16} />
        <span>{label}</span>
        {activeCount ? <b>{activeCount}</b> : null}
    </button>
);

const ClearFiltersButton = ({onClear}: {onClear: () => void}) => {
    const ref = useRef<HTMLButtonElement>(null);
    const native = useNativeGlassControl(ref, {
        filterRail: true,
        label: t('filters.clear'),
        symbol: 'xmark',
        onActivate: onClear,
    });
    return (
        <FloatingTooltip content={t('filters.clear')}>
            <button
                ref={ref}
                {...native}
                type="button"
                className="dg-filter-bar__overflow-clear"
                aria-label={t('filters.clear')}
                onClick={onClear}
            >
                <Xmark size={14} />
            </button>
        </FloatingTooltip>
    );
};

type FiltersPopupProps = {
    children: ReactNode;
    activeCount: number;
    hiddenCount?: number;
    compact: boolean;
    onClear?: () => void;
    boundaryId: string;
    open: boolean;
    setOpen: (open: boolean) => void;
};

// Compact groups retain whole filter menus, including their custom content.
function FiltersPopup(props: FiltersPopupProps) {
    const {children, activeCount, compact, onClear, boundaryId, open, setOpen} = props;
    const badge = compact ? activeCount : (props.hiddenCount ?? activeCount);
    const sheet = useFilterSheet();
    const anchorRef = useRef<HTMLButtonElement>(null);
    const {hoverProps, triggerProps, focusOnOpen, openFromActivation} = useHoverDisclosure(
        open,
        setOpen,
        {
            focusBoundaryId: boundaryId,
            nativeAnchorRef: anchorRef,
            hover: !sheet,
        },
    );
    // Beside visible filters the launcher holds only the rest of them.
    const label = t(compact ? 'filters.all' : 'filters.more');
    const usePicker = !sheet && !compact;
    const pickerSource = useNativePickerSource(label, true, undefined, usePicker);
    const native = useNativeGlassControl(anchorRef, {
        label,
        symbol: 'line.3.horizontal.decrease',
        compact: false,
        badge,
        onActivate: openFromActivation,
        picker: pickerSource.picker,
        onPickerChange: pickerSource.onPickerChange,
        onPickerQuery: pickerSource.onPickerQuery,
        onPickerOpenChange: (event) => {
            pickerSource.onPickerOpenChange(event);
            setOpen(event.open);
        },
    });

    const nativeActive = usePicker && Boolean(native['data-native-glass-active']);
    useEffect(() => {
        if (nativeActive) setOpen(false);
    }, [nativeActive, setOpen]);

    return (
        <div
            className="dg-filter-bar__overflow"
            data-ui-token-role="dg-control-material"
            {...(nativeActive ? {} : hoverProps)}
        >
            <FilterOverflowTrigger
                anchorRef={anchorRef}
                native={native}
                activeCount={badge}
                label={label}
                open={open}
                triggerProps={triggerProps}
            />
            {activeCount && onClear ? <ClearFiltersButton onClear={onClear} /> : null}
            <NativePickerSource source={pickerSource}>{children}</NativePickerSource>
            <FilterPopover
                title={label}
                open={open && !nativeActive}
                anchorRef={anchorRef}
                placement="bottom-start"
                onOpenChange={setOpen}
                focusOnOpen={focusOnOpen}
                restoreFocus
                interactionBoundaryId={boundaryId}
                allowOverflow
                className="dg-filter-bar__overflow-popup"
            >
                <div
                    className="dg-filter-bar__overflow-panel"
                    data-hover-boundary-id={boundaryId}
                    role={sheet ? undefined : 'dialog'}
                    aria-label={sheet ? undefined : label}
                    {...hoverProps}
                >
                    {children}
                </div>
            </FilterPopover>
        </div>
    );
}

const FOCUS_CONTROLS = 'summary, button, input, select, textarea, a[href]';

const loneMove = (
    tucked: boolean,
    {width, available, wanted}: {width: number; available: number; wanted: number},
) => {
    if (tucked) return available >= wanted ? 'show' : null;
    return width > available ? 'tuck' : null;
};

function useFilterCapacity(overflow: ReactNode, lone: boolean, open: boolean, mobile: boolean) {
    // A lone hidden filter comes out of its launcher wherever the row has room for it.
    const [tucked, setTucked] = useState(lone);
    const wanted = useRef(0);
    const hasOverflow = Boolean(overflow) && (!lone || tucked);
    const ref = useRef<HTMLDivElement>(null);
    const controlsRef = useRef<HTMLDivElement>(null);
    const overflowRef = useRef<HTMLDivElement>(null);
    const leadingRef = useRef<HTMLDivElement>(null);
    const [compact, setCompact] = useState(false);
    const boundaryId = useId();
    const currentCompact = useRef(false);
    const focusReturn = useRef<number | null>(null);
    useLayoutEffect(() => {
        if (mobile) return undefined;
        const node = ref.current;
        const controls = controlsRef.current;
        if (!node || !controls) return undefined;
        const rememberFocus = () => {
            const active = document.activeElement;
            const panel = document.querySelector(`[data-hover-boundary-id="${boundaryId}"]`);
            const owner = active?.closest<HTMLElement>('[data-hover-boundary-id]');
            if (
                controls.contains(active) ||
                owner?.dataset.hoverBoundaryId === boundaryId ||
                (!hasOverflow && overflowRef.current?.contains(active))
            ) {
                const origin = currentCompact.current ? panel : controls;
                focusReturn.current = Math.max(
                    0,
                    Array.from(origin?.querySelectorAll(FOCUS_CONTROLS) ?? []).indexOf(
                        active as Element,
                    ),
                );
            }
        };
        const update = () => {
            const leadingWidth = leadingRef.current?.offsetWidth ?? 0;
            const available = node.clientWidth - (leadingWidth ? leadingWidth + 7 : 0);
            if (!node.clientWidth) return;
            const reserved = hasOverflow ? (overflowRef.current?.offsetWidth ?? 0) + 7 : 0;
            // Keep mounted menu controls stable while focus moves away from an expanding search.
            if (open && currentCompact.current) return;
            const width = Math.max(controls.offsetWidth, controls.scrollWidth);
            const move = lone ? loneMove(tucked, {width, available, wanted: wanted.current}) : null;
            if (move === 'tuck') wanted.current = width;
            if (move && !open) {
                setTucked(move === 'tuck');
                return;
            }
            const next = width + reserved > available;
            if (next !== currentCompact.current) {
                rememberFocus();
                currentCompact.current = next;
                setCompact(next);
            }
        };
        const observer = new ResizeObserver(update);
        observer.observe(node);
        observer.observe(controls);
        if (overflowRef.current) observer.observe(overflowRef.current);
        if (leadingRef.current) observer.observe(leadingRef.current);
        update();
        return () => observer.disconnect();
    }, [hasOverflow, boundaryId, open, mobile, lone, tucked]);
    useLayoutEffect(() => {
        const index = focusReturn.current;
        focusReturn.current = null;
        if (index === null) return;
        const target = compact
            ? ref.current?.querySelector<HTMLElement>('.dg-filter-bar__overflow-trigger')
            : controlsRef.current?.querySelectorAll<HTMLElement>(FOCUS_CONTROLS)[index];
        (target ?? controlsRef.current?.querySelector<HTMLElement>(FOCUS_CONTROLS))?.focus();
    }, [compact]);
    return {ref, leadingRef, controlsRef, overflowRef, compact, boundaryId, hasOverflow};
}

const FilterLeading = ({
    ref,
    surface,
    children,
}: {
    ref: RefObject<HTMLDivElement | null>;
    surface: ContextType<typeof NativeSemanticSurfaceContext>;
    children?: ReactNode;
}) =>
    children ? (
        <NativeSemanticSurfaceContext value={surface}>
            <div className="dg-filters__leading" ref={ref}>
                {children}
            </div>
        </NativeSemanticSurfaceContext>
    ) : null;

const FilterLauncher = ({
    ref,
    shown,
    fallback,
    ...popup
}: FiltersPopupProps & {
    ref: RefObject<HTMLDivElement | null>;
    shown: boolean;
    fallback: boolean;
}) =>
    shown ? (
        <div
            ref={ref}
            className="dg-filters__overflow"
            data-native-semantic-fallback={fallback || undefined}
        >
            <FiltersPopup {...popup} />
        </div>
    ) : null;

export type FilterStripProps = {
    /** Shortcuts and the scope switch: always visible, and part of the native rail. */
    leading?: ReactNode;
    /** Hand-built filter controls, after the facets. */
    children?: ReactNode;
    overflow?: ReactNode;
    /** The overflow is a single filter. */
    loneOverflow?: boolean;
    activeCount?: number;
    /** Active filters of the launcher while the others stay visible beside it. */
    hiddenCount?: number;
    onClear?: () => void;
};

/** Measure the natural control width, including translated labels and selection badges. */
const wantsWideRail = (tablet: boolean, mobile: boolean, inToolbar: boolean) =>
    inToolbar && !mobile && tablet && isTauriShell();

/** The measured strip inside the filter bar (see `Filters`). */
export const FilterStrip = ({
    leading,
    children,
    overflow,
    loneOverflow = false,
    activeCount = 0,
    hiddenCount,
    onClear,
}: FilterStripProps) => {
    const [open, setOpen] = useState(false);
    const mobile = useMobileToolbarScope();
    const {
        ref,
        leadingRef,
        controlsRef,
        overflowRef,
        compact: desktopCompact,
        boundaryId,
        hasOverflow,
    } = useFilterCapacity(overflow, loneOverflow, open, mobile);
    const parentSurface = useContext(NativeSemanticSurfaceContext);
    const [rail] = useState(() => createNativeSemanticSurface('filterRail'));
    const railId = useId();
    const wideIPad = wantsWideRail(useTabletLayout(), mobile, Boolean(parentSurface));
    const native = useNativeSemanticSurface(ref, rail, railId, undefined, wideIPad);
    const inline = mobile || native;
    const compact = !inline && desktopCompact;

    return (
        <div
            className="dg-filters"
            ref={ref}
            data-compact={compact}
            data-native-semantic-surface={wideIPad ? 'filterRail' : undefined}
            data-native-semantic-rail-active={native ? true : undefined}
        >
            <FilterLeading ref={leadingRef} surface={wideIPad ? rail : parentSurface}>
                {leading}
            </FilterLeading>
            <div
                className={compact ? 'dg-filters__measurement' : 'dg-filters__inline'}
                inert={compact}
                aria-hidden={compact || undefined}
            >
                <NativeSemanticSurfaceContext value={wideIPad ? rail : parentSurface}>
                    <FilterControls
                        controlsRef={controlsRef}
                        inline={inline}
                        wideIPad={wideIPad}
                        {...{children, overflow, activeCount, onClear}}
                        showOverflow={inline ? true : !hasOverflow}
                    />
                </NativeSemanticSurfaceContext>
            </div>
            <FilterLauncher
                ref={overflowRef}
                shown={!inline && (compact || hasOverflow)}
                fallback={wideIPad}
                {...{activeCount, hiddenCount, compact, onClear, boundaryId, open, setOpen}}
            >
                {compact ? children : null}
                {overflow}
            </FilterLauncher>
        </div>
    );
};

function FilterControls({
    controlsRef,
    inline,
    showOverflow,
    wideIPad,
    children,
    overflow,
    activeCount,
    onClear,
}: {
    controlsRef: RefObject<HTMLDivElement | null>;
    inline: boolean;
    showOverflow: boolean;
    wideIPad: boolean;
    children: ReactNode;
    overflow?: ReactNode;
    activeCount: number;
    onClear?: () => void;
}) {
    const overflowControls =
        wideIPad && overflow ? (
            <div hidden={!showOverflow} className="dg-filters__rail-overflow">
                {overflow}
            </div>
        ) : (
            showOverflow && overflow
        );
    return (
        <div className="dg-filter-bar__controls" ref={controlsRef}>
            {children}
            {overflowControls}
            {inline && activeCount > 0 && onClear ? <ClearFiltersButton onClear={onClear} /> : null}
        </div>
    );
}
