import {t} from '../../intl';
import './FilterOptionsSkeleton.scss';
import {Skeleton} from '../../core';

/** Rows of a filter whose options are still loading; the native picker shows its text instead. */
export const FilterOptionsSkeleton = () => (
    <div className="dg-filter-options-skeleton dg-filter-menu__empty" role="status">
        <span className="dg-filter-options-skeleton__label">{t('common.loading')}</span>
        {[0, 1, 2].map((row) => (
            <span key={row} className="dg-filter-options-skeleton__row" aria-hidden="true">
                <Skeleton className="dg-filter-options-skeleton__mark" />
                <Skeleton className="dg-filter-options-skeleton__text" />
            </span>
        ))}
    </div>
);
