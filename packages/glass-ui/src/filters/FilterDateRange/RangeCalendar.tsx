import {useState} from 'react';
import {ChevronLeft, ChevronRight} from '../../lib/icons';
import {t} from '../../intl';
import {dateTime} from '@duckbugio/glass-intl/date';
import {type DateRange, dateLabel, dayKey, monthDays, rangeForDays} from './calendar';

type Props = DateRange & {onChange: (range: DateRange) => void};
export const RangeCalendar = ({timeFrom, timeTo, onChange}: Props) => {
    const [month, setMonth] = useState(() =>
        dateTime((timeFrom ?? timeTo ?? Date.now() / 1000) * 1000)
            .startOf('month')
            .format('YYYY-MM-DD'),
    );
    const [start, setStart] = useState<string | null>(null);
    const today = dateTime().format('YYYY-MM-DD');
    const from = start ?? (timeFrom === null ? null : dayKey(timeFrom));
    const to = start ? null : timeTo !== null && dayKey(timeTo);
    const moveMonth = (amount: number) =>
        setMonth(dateTime(month).add(amount, 'month').format('YYYY-MM-DD'));
    const select = (key: string) => {
        if (start) onChange(rangeForDays(start, key));
        else setStart(key);
    };
    return (
        <>
            <div className="dg-date-range__navigation">
                <button
                    type="button"
                    aria-label={t('filters.period.previous')}
                    onClick={() => moveMonth(-1)}
                >
                    <ChevronLeft size={16} />
                </button>
                <strong aria-live="polite">
                    {dateLabel(month, {month: 'long', year: 'numeric'})}
                </strong>
                <button
                    type="button"
                    aria-label={t('filters.period.next')}
                    onClick={() => moveMonth(1)}
                >
                    <ChevronRight size={16} />
                </button>
            </div>
            <p className="dg-date-range__hint" aria-live="polite">
                {t(start ? 'filters.period.chooseEnd' : 'filters.period.chooseStart')}
            </p>
            <div className="dg-date-range__grid">
                {monthDays(month)
                    .slice(0, 7)
                    .map((date) => (
                        <span key={date.valueOf()} className="dg-date-range__weekday">
                            {dateLabel(date.format('YYYY-MM-DD'), {weekday: 'short'})}
                        </span>
                    ))}
                {monthDays(month).map((date) => {
                    const key = date.format('YYYY-MM-DD');
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-label={dateLabel(key, {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                            })}
                            aria-pressed={key === from || key === to}
                            aria-current={key === today ? 'date' : undefined}
                            data-outside={key.slice(0, 7) !== month.slice(0, 7)}
                            data-range={Boolean(from && to && key > from && key < to)}
                            onClick={() => select(key)}
                        >
                            {date.date()}
                        </button>
                    );
                })}
            </div>
        </>
    );
};
