import {getLanguage} from '../../intl';
import {dateFormatter, dateTime} from '@duckbugio/glass-intl/date';

export type DateRange = {timeFrom: number | null; timeTo: number | null};
export const dayKey = (seconds: number) => dateTime(seconds * 1000).format('YYYY-MM-DD');
export const rangeForDays = (first: string, second: string): DateRange => {
    const [start, end] = [first, second].sort();
    return {
        timeFrom: Math.floor(dateTime(start).startOf('day').valueOf() / 1000),
        timeTo: Math.floor(dateTime(end).endOf('day').valueOf() / 1000),
    };
};
export const monthDays = (month: string) => {
    const start = dateTime(month).startOf('month');
    const offset = (start.day() + 6) % 7;
    return Array.from({length: 42}, (_, index) =>
        dateTime(start.valueOf()).add(index - offset, 'day'),
    );
};
export const dateLabel = (key: string, options: Intl.DateTimeFormatOptions) =>
    dateFormatter(getLanguage(), options).format(dateTime(key).toDate());
