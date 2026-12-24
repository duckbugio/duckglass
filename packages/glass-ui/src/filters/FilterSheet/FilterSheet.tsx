import {type ReactNode, type UIEvent, createContext, useContext, useRef} from 'react';
import {t} from '../../intl';
import {isTauriShell} from '../../platform/isTauriShell';
import {useTabletLayout} from '../../layout/useTabletLayout';
import {getCompactMediaQuery} from '../../layout/breakpoints';
import {useOptionalLayoutMedia} from '../../layout/layoutMediaContext';
import {useMediaQuery} from '../../lib/useMediaQuery';
import {
    NativeSemanticSurfaceContext,
    useNativeFilterRail,
} from '../../native/nativeSemanticSurface';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {Dialog} from '../../core/overlays';
import './FilterSheet.scss';

export const FilterSheetModeContext = createContext(false);

function updateTopEdge({currentTarget}: UIEvent<HTMLDivElement>) {
    const fade = `${Math.max(0, Math.min(16, currentTarget.scrollTop))}px`;
    if (currentTarget.style.getPropertyValue('--dg-filter-sheet-top-fade') !== fade)
        currentTarget.style.setProperty('--dg-filter-sheet-top-fade', fade);
}

export function useFilterSheet() {
    const preferSheet = useContext(FilterSheetModeContext);
    const layout = useOptionalLayoutMedia();
    const narrow = useMediaQuery(getCompactMediaQuery());
    const nativeRail = useNativeFilterRail();
    return preferSheet || nativeRail || (layout?.isMobileLayout ?? narrow);
}

/** Filters beside the native iPad rail open the same sheets as the rail itself. */
export function useFilterControlSheet() {
    const sheet = useFilterSheet();
    const inToolbar = useContext(NativeSemanticSurfaceContext) !== null;
    const tablet = useTabletLayout();
    return sheet || (inToolbar && tablet && isTauriShell());
}

/** Clearing the open filter is the sheet's own action, at the trailing edge of its header. */
const SheetClearButton = ({onClear}: {onClear: () => void}) => {
    const ref = useRef<HTMLButtonElement>(null);
    const native = useNativeGlassControl(ref, {
        label: t('common.clear'),
        symbol: '',
        compact: false,
        onActivate: onClear,
    });
    return (
        <button
            ref={ref}
            {...native}
            type="button"
            className="dg-filter-sheet__clear"
            onClick={onClear}
        >
            {t('common.clear')}
        </button>
    );
};

export function FilterSheet({
    open,
    title,
    onClear,
    onBack,
    onClose,
    onExited,
    children,
}: {
    open: boolean;
    title: string;
    /** Given while the filter has something to clear. */
    onClear?: () => void;
    /** Given on a page opened inside the sheet: Back stands at the leading edge, close trails. */
    onBack?: () => void;
    onClose: () => void;
    onExited?: () => void;
    children: ReactNode;
}) {
    return (
        <NativeSemanticSurfaceContext value={null}>
            <Dialog
                open={open}
                title={title}
                backButton={Boolean(onBack)}
                onBack={onBack}
                onClose={onClose}
                onExited={onExited}
                size="s"
                className="dg-filter-sheet"
                expandable
            >
                <Dialog.Header
                    caption={title}
                    actions={onClear ? <SheetClearButton onClear={onClear} /> : undefined}
                />
                <Dialog.Body onScroll={updateTopEdge}>{children}</Dialog.Body>
            </Dialog>
        </NativeSemanticSurfaceContext>
    );
}
