import {type ComponentProps, type FC, type ReactNode} from 'react';
import {Icon} from '../../core';
import {Xmark} from '../../lib/icons';
import type {useHoverDisclosure} from '../../lib/useHoverDisclosure';
import {t} from '../../intl';
import {MonthGrid} from '../FilterMonths/MonthGrid';
import {FilterOptionsSkeleton} from '../FilterSheet';
import {
    FilterOptionSeparator,
    groupFilterOptions,
    optionsHaveMarks,
} from '../FilterSheet/filterOptions';
import {type FilterOption, FilterOptionRow} from '../FilterOptionRow/FilterOptionRow';

const FilterOptions: FC<{
    options: FilterOption[];
    value: string[];
    selectionMode: 'multiple' | 'single';
    radioName: string;
    onChange: (value: string[]) => void;
    onClose: () => void;
}> = ({options, value, selectionMode, radioName, onChange, onClose}) => {
    const {resets, choices} = groupFilterOptions(options, selectionMode === 'single');
    const marked = optionsHaveMarks(choices);
    const renderOption = (option: FilterOption) => (
        <FilterOptionRow
            key={option.value}
            option={option}
            checked={value.includes(option.value)}
            selectionMode={selectionMode}
            marked={marked}
            name={selectionMode === 'single' ? radioName : undefined}
            onChange={(next) => {
                if (selectionMode === 'single') {
                    if (!value.includes(option.value)) onChange([option.value]);
                    onClose();
                    return;
                }
                onChange(
                    next ? [...value, option.value] : value.filter((item) => item !== option.value),
                );
            }}
        />
    );
    return (
        <>
            {resets.map((option) =>
                renderOption({
                    ...option,
                    reset: true,
                    groupStart: undefined,
                    separatorBefore: false,
                }),
            )}
            {choices.map((option, index) =>
                renderOption(
                    index === 0 && resets.length ? {...option, separatorBefore: true} : option,
                ),
            )}
        </>
    );
};

export const FilterMenuContent = ({
    hoverProps,
    search,
    emptyContent,
    loading,
    footer,
    onClear,
    boundaryId,
    layout,
    ...options
}: ComponentProps<typeof FilterOptions> & {
    layout?: 'list' | 'months';
    hoverProps: Partial<ReturnType<typeof useHoverDisclosure>['hoverProps']>;
    search?: ReactNode;
    emptyContent?: ReactNode;
    loading?: boolean;
    footer?: ReactNode;
    onClear?: () => void;
    boundaryId?: string;
}) => (
    <div
        className="dg-filter-menu dg-filter-menu--floating"
        data-selection-mode={options.selectionMode}
        data-hover-boundary-id={boundaryId}
        {...hoverProps}
    >
        {search ? <div className="dg-filter-menu__search">{search}</div> : null}
        <div className="dg-filter-menu__floating-menu">
            {layout === 'months' ? (
                <MonthGrid
                    options={options.options}
                    value={options.value}
                    onChange={options.onChange}
                    onClose={options.onClose}
                />
            ) : (
                <FilterOptions {...options} />
            )}
            {loading ? <FilterOptionsSkeleton /> : null}
            {options.options.length === 0 && emptyContent && !loading ? (
                <div className="dg-filter-menu__empty">{emptyContent}</div>
            ) : null}
            {footer}
            {onClear ? (
                <>
                    <FilterOptionSeparator />
                    <button type="button" className="dg-filter-menu__clear" onClick={onClear}>
                        <i className="dg-filter-option-mark" aria-hidden="true">
                            <Icon data={Xmark} size={14} />
                        </i>
                        {t('common.clear')}
                    </button>
                </>
            ) : null}
        </div>
    </div>
);

export type FilterMenuContentData = Omit<
    ComponentProps<typeof FilterMenuContent>,
    'hoverProps' | 'boundaryId' | 'radioName'
>;

/** The web surface of a filter: a sheet on mobile and a popup on desktop. */
