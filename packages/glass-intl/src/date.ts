import {getDateTimeFormatter, getRelativeTimeFormatter} from './cache.js';
import {type DateInput, dateTime, parseDateInput} from './dateTime.js';
import {getLocale, intl, t} from './intl.js';
import {dateStrings} from './locales.js';
import {getTimeZone, subscribeTimeZone} from './timezone.js';

export {getDateTimeFormatter} from './cache.js';
export {
    type DateInput,
    type DurationUnit,
    type StartUnit,
    ZonedDateTime,
    dateTime,
    parseDateInput,
} from './dateTime.js';

for (const [language, strings] of Object.entries(dateStrings))
    intl.registerDefaults(language, strings);

const MINUTE = 60_000;
const HOUR_MINUTES = 60;

/** A shared formatter in the display zone and, by default, the app's language. */
export function dateFormatter(
    locale: string | string[] = getLocale(),
    options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormat {
    return getDateTimeFormatter(locale, {...options, timeZone: getTimeZone()});
}

export type DateFormatOptions = Intl.DateTimeFormatOptions & {showTime?: boolean};

const toDate = (value: DateInput) => {
    const date = new Date(typeof value === 'string' ? parseDateInput(value) : value);
    if (Number.isNaN(date.getTime())) throw new Error('Invalid date');
    return date;
};

/** "26 November 2026"; with `showTime`, also the time. Throws on an invalid date. */
export function formatDate(
    value: DateInput,
    locale: string | string[] = getLocale(),
    options: DateFormatOptions = {year: 'numeric', month: 'long', day: 'numeric', showTime: false},
): string {
    const date = toDate(value);
    const dateOptions: Intl.DateTimeFormatOptions = {
        year: options.year ?? 'numeric',
        month: options.month ?? 'long',
        day: options.day ?? 'numeric',
    };
    const full: Intl.DateTimeFormatOptions = options.showTime
        ? {
              ...dateOptions,
              hour: options.hour ?? '2-digit',
              minute: options.minute ?? '2-digit',
              second: options.second,
              // One clock in the product: the 24-hour time every row and bubble shows.
              ...(options.hour12 === undefined && {hourCycle: options.hourCycle ?? 'h23'}),
          }
        : dateOptions;
    return dateFormatter(locale, full).format(date);
}

/** "26 November 2026, 15:17". Throws on an invalid date. */
export function formatDateTime(
    value: DateInput,
    locale: string | string[] = getLocale(),
    options: Intl.DateTimeFormatOptions = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    },
): string {
    return formatDate(value, locale, {...options, showTime: true});
}

/** A range in one label: "3–5 Mar 2026". */
export function formatRange(
    from: DateInput,
    to: DateInput,
    locale: string | string[] = getLocale(),
    options: Intl.DateTimeFormatOptions = {year: 'numeric', month: 'short', day: 'numeric'},
): string {
    return dateFormatter(locale, options).formatRange(toDate(from), toDate(to));
}

/** The clock time of a moment as every row and bubble shows it: 24-hour "HH:mm". */
export const clockTime = (value: DateInput): string => dateTime(toDate(value)).format('HH:mm');

export type HumanDateTimeOptions = {
    /** "just now" and "5 min ago" within the last hour; default true. */
    relativeMinutes?: boolean;
    /**
     * For the corner of a row, where the moment shares a line with the title: the clock time
     * today, "yesterday", then the day and month ("22 Dec").
     */
    compact?: boolean;
};

/** An older day; the year is said only when it is not the current one. */
const olderDay = (date: Date, now: Date, options: Intl.DateTimeFormatOptions): string => {
    const year = (value: Date) => dateTime(value).format('YYYY');
    return dateFormatter(getLocale(), {
        day: 'numeric',
        year: year(date) === year(now) ? undefined : 'numeric',
        ...options,
    }).format(date);
};

/**
 * The canonical moment label for lists and rows ("today at 15:17", "yesterday at 09:02",
 * "26 November, 15:17", with the year when it is not the current one; with `compact`,
 * "15:17", "yesterday", "26 Nov"), in the display zone.
 */
export function humanDateTime(
    value: DateInput,
    {relativeMinutes = true, compact = false}: HumanDateTimeOptions = {},
): string {
    const date = new Date(typeof value === 'string' ? parseDateInput(value) : value);
    const now = new Date();
    const today = dateTime(now).format('YYYY-MM-DD');
    const yesterday = dateTime(now).subtract(1, 'day').format('YYYY-MM-DD');
    const day = dateTime(date).format('YYYY-MM-DD');
    const minutes = Math.floor((now.getTime() - date.getTime()) / MINUTE);
    if (compact) {
        if (day === today) return clockTime(date);
        if (day === yesterday)
            return new Intl.RelativeTimeFormat(getLocale(), {numeric: 'auto'}).format(-1, 'day');
        return olderDay(date, now, {month: 'short'});
    }
    if (day === today) {
        if (relativeMinutes && minutes < 1) return t('glass.datetime.justNow');
        if (relativeMinutes && minutes < HOUR_MINUTES)
            return t('glass.datetime.minutesAgo', {count: minutes});
        return t('glass.datetime.todayAt', {time: clockTime(date)});
    }
    if (day === yesterday) return t('glass.datetime.yesterdayAt', {time: clockTime(date)});
    return olderDay(date, now, {
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    });
}

const DAY = 24 * 60 * MINUTE;

/** Whole calendar days from `now` to `value` on the wall clock of `zone`. */
const calendarDays = (value: number, now: number, zone: string) =>
    // Days are 23 or 25 hours across DST: round, the midnights are whole days apart.
    Math.round(
        (dateTime(value, zone).startOf('day').valueOf() -
            dateTime(now, zone).startOf('day').valueOf()) /
            DAY,
    );

const DAY_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 365],
    ['month', 30],
    ['week', 7],
    ['day', 1],
];

/**
 * "in 3 days", "5 minutes ago", "yesterday", in the largest whole unit. Under a day it counts
 * hours, minutes and seconds; from a day on it counts calendar days in the display zone, so
 * 47 hours ago is "2 days ago" when that was the day before yesterday.
 */
export function relativeTime(
    value: DateInput,
    {
        now = Date.now(),
        locale = getLocale(),
        ...options
    }: Intl.RelativeTimeFormatOptions & {now?: number; locale?: string} = {},
): string {
    const formatter = getRelativeTimeFormatter(locale, {numeric: 'auto', ...options});
    const ms = toDate(value).getTime();
    const diff = ms - now;
    // A 25-hour DST day can hold more than 24 hours within one calendar day.
    const days = Math.abs(diff) < DAY ? 0 : calendarDays(ms, now, getTimeZone());
    if (days === 0) {
        if (Math.abs(diff) >= 60 * MINUTE)
            return formatter.format(Math.trunc(diff / (60 * MINUTE)), 'hour');
        if (Math.abs(diff) >= MINUTE) return formatter.format(Math.trunc(diff / MINUTE), 'minute');
        return formatter.format(Math.trunc(diff / 1000), 'second');
    }
    const [unit, size] = DAY_UNITS.find(([, length]) => Math.abs(days) >= length) ?? ['day', 1];
    return formatter.format(Math.trunc(days / size), unit);
}

/** Midnight of the day of `ms` on the wall clock of `zone` (default: the display zone). */
export const startOfDay = (ms: number, zone: string = getTimeZone()): number =>
    dateTime(ms, zone).startOf('day').valueOf();

/** The same wall-clock time `days` calendar days later (23 or 25 hours across DST). */
export const addDays = (ms: number, days: number, zone: string = getTimeZone()): number =>
    dateTime(ms, zone).add(days, 'day').valueOf();

const createDayClock = () => {
    const listeners = new Set<() => void>();
    let day = startOfDay(Date.now());
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unwatchZone: (() => void) | undefined;
    const hidden = () => typeof document !== 'undefined' && document.hidden;
    const stop = () => {
        if (timer === undefined) return;
        clearTimeout(timer);
        timer = undefined;
    };
    const refresh = () => {
        stop();
        const next = startOfDay(Date.now());
        if (day !== next) {
            day = next;
            listeners.forEach((listener) => listener());
        }
        if (hidden() || listeners.size === 0) return;
        timer = setTimeout(refresh, Math.max(1, addDays(next, 1) - Date.now()));
    };
    const onVisibility = () => {
        if (hidden()) stop();
        else refresh();
    };
    return {
        getSnapshot: (): number => (listeners.size ? day : startOfDay(Date.now())),
        subscribe: (listener: () => void): (() => void) => {
            listeners.add(listener);
            if (listeners.size === 1) {
                if (typeof window !== 'undefined') window.addEventListener('focus', onVisibility);
                if (typeof document !== 'undefined')
                    document.addEventListener('visibilitychange', onVisibility);
                unwatchZone = subscribeTimeZone(refresh);
                // Unsubscribed readers computed the day fresh; start from it without a change.
                day = startOfDay(Date.now());
                refresh();
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                stop();
                unwatchZone?.();
                unwatchZone = undefined;
                if (typeof window !== 'undefined')
                    window.removeEventListener('focus', onVisibility);
                if (typeof document !== 'undefined')
                    document.removeEventListener('visibilitychange', onVisibility);
            };
        },
    };
};

/**
 * Midnight of today in the display zone, as a store for `useSyncExternalStore`: one timer per
 * app, paused while the page is hidden; subscribers hear only a change of day or zone.
 */
export const dayStart = createDayClock();
