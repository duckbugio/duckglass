import type {ComponentProps} from 'react';
import {Popup} from '../../core/popup';
import {FilterSheet, useFilterSheet} from './FilterSheet';

export function FilterPopover({
    title,
    open,
    onClose,
    onOpenChange,
    onSheetExited,
    children,
    ...props
}: ComponentProps<typeof Popup> & {title: string; onSheetExited?: () => void}) {
    const sheet = useFilterSheet();
    return sheet ? (
        <FilterSheet
            open={open}
            title={title}
            onExited={onSheetExited}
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
