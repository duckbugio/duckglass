import type {ComponentProps} from 'react';
import {Popup} from '../../core/popup';
import {FilterSheet, useFilterSheet} from './FilterSheet';

export function FilterPopover({
    title,
    open,
    onClose,
    onOpenChange,
    onSheetExited,
    onSheetBack,
    children,
    ...props
}: ComponentProps<typeof Popup> & {
    title: string;
    onSheetExited?: () => void;
    /** Given on a page opened inside the sheet. A popup has no header: its content has the Back. */
    onSheetBack?: () => void;
}) {
    const sheet = useFilterSheet();
    return sheet ? (
        <FilterSheet
            open={open}
            title={title}
            onExited={onSheetExited}
            onBack={onSheetBack}
            onClose={() => {
                onOpenChange?.(false);
                onClose?.();
            }}
        >
            {children}
        </FilterSheet>
    ) : (
        <Popup open={open} onClose={onClose} onOpenChange={onOpenChange} {...props}>
            {children}
        </Popup>
    );
}
