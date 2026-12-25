import {Check} from '../../lib/icons';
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

type IconOption = {icon?: IconSource; color?: string};

/** An option's own icon; "All" clears the filter and has none, as a choice would. */
export function FilterOptionIcon({option}: {option: IconOption}) {
    const data = option.icon;
    if (!data) return null;
    return (
        <span className="dg-filter-option-icon" aria-hidden="true">
            <Icon data={data} size={18} style={{color: option.color}} />
        </span>
    );
}
