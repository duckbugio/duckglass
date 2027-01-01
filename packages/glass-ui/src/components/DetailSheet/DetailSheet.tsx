import {type ReactNode, type UIEvent, useState} from 'react';
import {Drawer} from '../../core';
import type {NativeBackground} from '../../core/useOverlayLayer';
import {NativeGlassScrollContent} from '../../native/NativeGlassScrollContent';
import {SheetTitleContext} from '../../layout/sheetTitleContext';
import {useSheetUnderHeader} from '../SheetSection/useSheetUnderHeader';
import './DetailSheet.scss';

/**
 * How wide the sheet is on a wide window (desktop web, macOS): `wide`, the page's full width
 * with an 880 px column, for content (logs, maps, list-detail and entity-detail sheets);
 * `compact`, a centred card of about 700 px over a dimmed backdrop, as a macOS sheet, for
 * settings and actions (settings forms, a profile, connection steps). Phones, iPhone and
 * iPad are not affected.
 */
export type DetailSheetSize = 'wide' | 'compact';

export type DetailSheetProps = {
    open: boolean;
    title: string;
    /** A quiet second line under the title, such as the date of the entity. */
    subtitle?: ReactNode;
    onClose: () => void;
    onExited?: () => void;
    children: ReactNode;
    className?: string;
    scroll?: boolean;
    /** A half-height sheet dims native controls above it instead of hiding them. */
    nativeBackground?: NativeBackground;
    nativeDismissGuard?: boolean;
    backButton?: boolean;
    /** Returns to the previous step while other dismissals close the layer. */
    onBack?: () => void;
    headerActions?: ReactNode;
    size?: DetailSheetSize;
    /**
     * The width of an entity that stands beside its list: a card at the right edge of a wide
     * window, a sheet on a phone (Drawer `variant="panel"`).
     */
    panel?: number;
};

/** Marks the layer while its own body is scrolled, so the header's edge appears (native sheet). */
const markUnderHeader = ({target, currentTarget}: UIEvent<HTMLElement>) => {
    if (target !== currentTarget) return;
    currentTarget.parentElement?.toggleAttribute('data-under-header', currentTarget.scrollTop > 0);
};

/** Shared bottom layer for contextual content on phones and desktop. */
export function DetailSheet({
    open,
    size = 'wide',
    title,
    subtitle,
    onClose,
    onExited,
    children,
    className,
    scroll = true,
    nativeBackground,
    nativeDismissGuard,
    backButton,
    onBack,
    headerActions,
    panel,
}: DetailSheetProps) {
    const [layer, setLayer] = useState<HTMLDivElement | null>(null);
    // A layer that scrolls its own content runs under the native sheet's header by itself.
    useSheetUnderHeader(scroll ? layer : null);
    return (
        <Drawer
            open={open}
            variant={panel ? 'panel' : 'layer'}
            size={panel}
            title={title}
            subtitle={subtitle}
            backButton={backButton}
            onBack={onBack}
            headerActions={headerActions}
            nativeBackground={nativeBackground}
            nativeDismissGuard={nativeDismissGuard}
            onOpenChange={(next) => !next && onClose()}
            onExited={onExited}
        >
            <SheetTitleContext value={title}>
                <div
                    ref={setLayer}
                    className={[
                        'dg-detail-sheet',
                        size === 'compact' && 'dg-detail-sheet--compact',
                        className,
                    ]
                        .filter(Boolean)
                        .join(' ')}
                >
                    <div
                        className="dg-detail-sheet__body"
                        data-scroll={scroll}
                        onScroll={markUnderHeader}
                    >
                        {scroll ? (
                            <NativeGlassScrollContent>{children}</NativeGlassScrollContent>
                        ) : (
                            children
                        )}
                    </div>
                </div>
            </SheetTitleContext>
        </Drawer>
    );
}
