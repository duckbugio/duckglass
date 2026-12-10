import {useState} from 'react';
import {ChevronLeft, ChevronRight} from '../../lib/icons';
import {t} from '../../intl';
import type {FilterOption} from '../FilterOptionRow/FilterOptionRow';
import {dateLabel} from '../FilterDateRange/calendar';
import './MonthGrid.scss';

const MONTHS = Array.from({length: 12}, (_, index) => String(index + 1).padStart(2, '0'));

/**
 * A month facet's body: the year between two arrows and its twelve months, three to a row.
 * Options are `YYYY-MM`; a month with no option is shown but cannot be chosen, and the arrows
 * stop at the first and last year with one.
 */
export function MonthGrid({
    options,
    value,
    onChange,
    onClose,
}: {
    options: FilterOption[];
    value: string[];
    onChange: (value: string[]) => void;
    onClose: () => void;
}) {
    const available = new Set(options.map((option) => option.value));
    const years = [...new Set(options.map((option) => option.value.slice(0, 4)))].sort();
    const current = new Date();
    const thisMonth = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`;
    const [year, setYear] = useState(
        () => (value[0] ?? thisMonth).slice(0, 4) || years[years.length - 1] || '',
    );
    const at = years.indexOf(year);
    const move = (step: number) => setYear(years[at + step] ?? year);
    return (
        <div className="dg-month-grid">
            <div className="dg-month-grid__navigation">
                <button
                    type="button"
                    aria-label={t('filters.year.previous')}
                    disabled={at <= 0}
                    onClick={() => move(-1)}
                >
                    <ChevronLeft size={16} />
                </button>
                <strong aria-live="polite">{year}</strong>
                <button
                    type="button"
                    aria-label={t('filters.year.next')}
                    disabled={at < 0 || at >= years.length - 1}
                    onClick={() => move(1)}
                >
                    <ChevronRight size={16} />
                </button>
            </div>
            <div className="dg-month-grid__months">
                {MONTHS.map((month) => {
                    const key = `${year}-${month}`;
                    const label = dateLabel(`${key}-01`, {month: 'long'});
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-label={dateLabel(`${key}-01`, {month: 'long', year: 'numeric'})}
                            aria-pressed={value.includes(key)}
                            aria-current={key === thisMonth ? 'date' : undefined}
                            disabled={!available.has(key)}
                            onClick={() => {
                                onChange([key]);
                                onClose();
                            }}
                        >
                            {label.charAt(0).toLocaleUpperCase() + label.slice(1)}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
