import type {DialogProps} from './overlays';
import {joinClassNames} from './primitives';

export const sheetClassNames = (
    sheet: boolean,
    mode: string,
    expandable: boolean,
    elastic: boolean,
) =>
    sheet
        ? joinClassNames(
              'dg-modal--sheet',
              `dg-modal--sheet-${mode}`,
              mode === 'compact' && expandable && 'dg-modal--sheet-expandable',
              elastic && 'dg-modal--elastic-glass',
          )
        : undefined;

export const defaultSheetMode = (size: string | number): 'compact' | 'large' =>
    ['l', 'xl', 'panel', 'assistant', 'run'].includes(String(size)) ? 'large' : 'compact';

export const resolveDialogOptions = ({
    size,
    sheetMode,
    expandable,
    nativeDismissGuard,
}: DialogProps) => {
    const resolvedSize = size ?? 'm';
    return {
        size: resolvedSize,
        sheetMode: sheetMode ?? defaultSheetMode(resolvedSize),
        expandable: Boolean(expandable),
        nativeDismissGuard: Boolean(nativeDismissGuard),
    };
};
