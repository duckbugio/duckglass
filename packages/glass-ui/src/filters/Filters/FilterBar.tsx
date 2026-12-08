import type {Ref} from 'react';
import {type FilterFacet, FilterFacetMenus, activeFacetCount} from '../FilterFacets/FilterFacets';
import {FilterStrip, type FilterStripProps} from './Filters';

export type FiltersProps = FilterStripProps & {
    /** The facets of the page, drawn as toolbar menus; `activeCount` defaults to their active ones. */
    facets?: FilterFacet[];
    /** The filter bar (`.dg-filter-bar`), the element that holds the strip. */
    ref?: Ref<HTMLDivElement>;
    className?: string;
};

/** The filter strip of a page: its own bar, facets and hand-built controls, measured overflow. */
export const Filters = ({
    ref,
    className,
    facets,
    children,
    activeCount,
    ...props
}: FiltersProps) => (
    <div ref={ref} className={['dg-filter-bar', className].filter(Boolean).join(' ')}>
        <FilterStrip
            {...props}
            activeCount={activeCount ?? (facets ? activeFacetCount(facets) : 0)}
        >
            {facets ? <FilterFacetMenus facets={facets} /> : null}
            {children}
        </FilterStrip>
    </div>
);
