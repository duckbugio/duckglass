import type {ReactNode} from 'react';
import type {IconSource} from '../../lib/icons';
import {FilterSelect} from '../FilterSelect';
import {FilterMenu, type FilterOption} from '../FilterMenu/FilterMenu';

/** One filter of a section, independent of where it is drawn. */
export type FilterFacet = {
    id: string;
    label: string;
    icon: IconSource;
    selectionMode?: 'multiple' | 'single';
    value: string[];
    /** Whether the value differs from the section's default view. */
    active: boolean;
    options: FilterOption[];
    onChange: (value: string[]) => void;
    /** Returns a multiple choice to its default; an empty selection unless given. */
    onClear?: () => void;
    /** Badge when the value itself does not say it. */
    count?: number;
    /** Use the web popup for content the native picker cannot represent. */
    nativePicker?: boolean;
    onOpen?: () => void;
    emptyContent?: ReactNode;
    /** Options are still loading. */
    loading?: boolean;
    footer?: ReactNode;
    searchable?: boolean;
    /**
     * `months`: the options are `YYYY-MM` and the body is a year with its twelve months, three
     * to a row, instead of a list (a period of one month). Single choice.
     */
    layout?: 'list' | 'months';
};

export const activeFacetCount = (facets: FilterFacet[]) =>
    facets.filter(({active}) => active).length;

const selectedCount = ({active, value, count = value.filter(Boolean).length}: FilterFacet) =>
    active ? Math.max(1, count) : 0;

/** Toolbar pills: the phone and iPad rails and the desktop toolbar. */
export const FilterFacetMenus = ({facets}: {facets: FilterFacet[]}) =>
    facets.map((facet) => (
        <FilterMenu
            key={facet.id}
            label={facet.label}
            icon={facet.icon}
            selectionMode={facet.selectionMode}
            value={facet.value}
            activeCount={selectedCount(facet)}
            options={facet.options}
            onChange={facet.onChange}
            onClear={facet.onClear}
            nativePicker={facet.nativePicker}
            onOpen={facet.onOpen}
            emptyContent={facet.emptyContent}
            loading={facet.loading}
            footer={facet.footer}
            layout={facet.layout}
        />
    ));

/** Form fields: the desktop filter column of a page. */
export const FilterFacetFields = ({facets}: {facets: FilterFacet[]}) =>
    facets.map((facet) => {
        const multiple = facet.selectionMode !== 'single';
        return (
            <FilterSelect
                key={facet.id}
                icon={facet.icon}
                placeholder={facet.label}
                triggerLabel={facet.label}
                className={facet.active ? 'dg-filter-field--active' : undefined}
                value={facet.value}
                options={facet.options.map(
                    ({value, content, icon, color, reset, disabled, searchText}) => ({
                        value,
                        content,
                        icon,
                        color,
                        reset,
                        disabled,
                        searchText,
                    }),
                )}
                multiple={multiple}
                hasClear={multiple}
                filterable={facet.searchable}
                emptyContent={facet.emptyContent}
                loading={facet.loading}
                footer={facet.footer}
                onUpdate={facet.onChange}
                onClear={facet.onClear}
            />
        );
    });
