import type {ReactNode} from 'react';
import {Check, List} from '../../lib/icons';
import {Icon} from '../../core/primitives';
import type {IconSource} from '../../lib/icons';
import './filterOptions.scss';

export function groupFilterOptions<T extends {value: string; reset?: boolean}>(
    options: readonly T[],
    emptyIsReset = false,
) {
    const resets: T[] = [];
    const choices: T[] = [];
    for (const option of options) {
        const reset = option.reset ?? (emptyIsReset && option.value === '');
        (reset ? resets : choices).push(option);
    }
    return {resets, choices};
}

export function FilterOptionSeparator({label, className}: {label?: string; className?: string}) {
    return (
        <div
            className={
                className ? `dg-filter-option-separator ${className}` : 'dg-filter-option-separator'
            }
            role="separator"
            aria-label={label}
        />
    );
}

export function FilterOptionMark() {
    return (
        <i className="dg-filter-option-mark" aria-hidden="true" data-native-picker-decoration>
            <Check size={14} />
        </i>
    );
}

type IconOption = {content?: ReactNode; icon?: IconSource; color?: string};

/** Whether the choices tell themselves apart by a mark: an icon, a colour dot or an avatar. */
export const optionsHaveMarks = (
    options: readonly (IconOption & {value: string; reset?: boolean; participant?: unknown})[],
) =>
    options.some(
        ({value, reset, icon, color, content, participant}) =>
            value !== '' &&
            !reset &&
            Boolean(
                icon ??
                color ??
                participant ??
                (content !== undefined && typeof content !== 'string'),
            ),
    );

/**
 * An option's own icon. The filter's icon is never repeated on every option, and "All" leads
 * with one only beside marked options, to keep their column.
 */
export function FilterOptionIcon({
    option,
    reset,
    marked,
}: {
    option: IconOption;
    reset?: boolean;
    marked?: boolean;
}) {
    const data = option.icon ?? (reset && marked ? List : undefined);
    if (!data) return null;
    return (
        <span className="dg-filter-option-icon" aria-hidden="true">
            <Icon data={data} size={18} style={{color: option.color}} />
        </span>
    );
}
