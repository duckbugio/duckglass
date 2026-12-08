import {useRef} from 'react';

export const useTableSelection = (
    rowIds: string[],
    activeIds: string[],
    disabledIds: Set<string>,
    onSelectionChange?: (ids: string[]) => void,
) => {
    const anchor = useRef<string | null>(null);
    const selectRow = (id: string, checked: boolean, shiftKey: boolean) => {
        const start = anchor.current === null ? -1 : rowIds.indexOf(anchor.current);
        const end = rowIds.indexOf(id);
        const range =
            shiftKey && start >= 0
                ? rowIds.slice(Math.min(start, end), Math.max(start, end) + 1)
                : [id];
        const next = new Set(activeIds);
        range.forEach((rowId) => {
            if (disabledIds.has(rowId)) return;
            if (checked) next.add(rowId);
            else next.delete(rowId);
        });
        anchor.current = id;
        onSelectionChange?.([...next]);
    };
    const selectAll = (ids: string[]) => {
        anchor.current = null;
        onSelectionChange?.(ids);
    };
    return {selectRow, selectAll};
};
