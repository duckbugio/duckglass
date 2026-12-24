import type {CSSProperties, FC, ReactNode} from 'react';
import {
    FilterOptionIcon,
    FilterOptionMark,
    FilterOptionSeparator,
} from '../FilterSheet/filterOptions';
import type {IconSource} from '../../lib/icons';
import './FilterOptionRow.scss';

export type FilterOption = {
    value: string;
    content: ReactNode;
    icon?: IconSource;
    /** Tints the icon; alone it draws a dot. */
    color?: string;
    // Names the group this option opens within a flat list (e.g. the AI
    // employees below the people). Set, it draws a gradient hairline above the
    // row and gives it this label: the row is generic, so the name has to come
    // from the list that knows what starts here.
    groupStart?: string;
    separatorBefore?: boolean;
    /** Visible name of the group this option opens. */
    groupLabel?: string;
    reset?: boolean;
    disabled?: boolean;
    /** Plain text of rich content, for search. */
    searchText?: string;
};

type Props = {
    option: FilterOption;
    checked: boolean;
    selectionMode?: 'multiple' | 'single';
    name?: string;
    /** The other options have marks, so a reset leads with one too. */
    marked?: boolean;
    onChange: (checked: boolean) => void;
    /** A second control of the row (its details), after the choice and outside its label. */
    accessory?: ReactNode;
};

export const FilterOptionRow: FC<Props> = ({
    option,
    checked,
    selectionMode = 'multiple',
    name,
    marked,
    onChange,
    accessory,
}) => {
    const choice = (
        <label
            className="dg-filter-menu-option"
            data-checked={checked ? 'true' : undefined}
            data-disabled={option.disabled ? 'true' : undefined}
        >
            <input
                type={selectionMode === 'single' ? 'radio' : 'checkbox'}
                name={name}
                checked={checked}
                disabled={option.disabled}
                onChange={() => onChange(!checked)}
                // Choosing the current radio again still confirms and closes the menu.
                onClick={selectionMode === 'single' && checked ? () => onChange(true) : undefined}
            />
            <FilterOptionIcon option={option} reset={option.reset} marked={marked} />
            {option.color && !option.icon ? (
                <i
                    className="dg-filter-menu-option__color"
                    aria-hidden="true"
                    style={{'--dg-filter-option-color': option.color} as CSSProperties}
                />
            ) : null}
            <span className="dg-filter-menu-option__content">{option.content}</span>
            <FilterOptionMark />
        </label>
    );
    return (
        <>
            {option.groupStart || option.separatorBefore ? (
                <FilterOptionSeparator
                    className="dg-filter-menu__divider"
                    label={option.groupStart}
                />
            ) : null}
            {option.groupLabel ? (
                <div className="dg-filter-menu__group-label">
                    <FilterOptionSeparator label={option.groupLabel} />
                    <span aria-hidden="true">{option.groupLabel}</span>
                </div>
            ) : null}
            {accessory ? (
                <div className="dg-filter-menu-option-line">
                    {choice}
                    {accessory}
                </div>
            ) : (
                choice
            )}
        </>
    );
};
