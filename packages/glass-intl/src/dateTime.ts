import {getTimeZone, wallParts, wallTimeToInstant, zoneOffset} from './timezone.js';

export type DateInput = Date | number | string;

/** Units of `add`, `subtract`; calendar units keep the wall-clock time across DST changes. */
export type DurationUnit =
    'millisecond' | 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

/** Units of `startOf` and `endOf`. */
export type StartUnit = 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year';

const EXACT: Partial<Record<DurationUnit, number>> = {
    millisecond: 1,
    second: 1000,
    minute: 60_000,
    hour: 3_600_000,
};

const WALL_INPUT = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/;

/**
 * Milliseconds of a date input. A date or date-time string without a zone (`2026-03-08`,
 * `2026-03-08T09:30`) is a wall-clock time in `zone`; anything else is an instant.
 */
export function parseDateInput(input: DateInput, zone: string = getTimeZone()): number {
    if (input instanceof Date) return input.getTime();
    if (typeof input === 'number') return input;
    const wall = WALL_INPUT.exec(input.trim());
    if (!wall) return Date.parse(input);
    const [, year, month, day, hour = '0', minute = '0', second = '0', fraction = '0'] = wall;
    return wallTimeToInstant(
        {
            year: Number(year),
            month: Number(month),
            day: Number(day),
            hour: Number(hour),
            minute: Number(minute),
            second: Number(second),
            millisecond: Number(fraction.padEnd(3, '0')),
        },
        zone,
    );
}

const pad = (value: number, length = 2) => String(Math.abs(value)).padStart(length, '0');

const offsetText = (minutes: number, separator: string) =>
    `${minutes < 0 ? '-' : '+'}${pad(Math.trunc(Math.abs(minutes) / 60))}${separator}${pad(Math.abs(minutes) % 60)}`;

const TOKENS = /\[([^\]]*)]|YYYY|YY|MM|M|DD|D|HH|H|hh|h|mm|m|ss|s|SSS|A|a|ZZ|Z|d/g;

/**
 * An instant seen on the wall clock of one time zone. Immutable: every operation returns a new
 * value. It covers what apps need from a date library (format, start and end of a unit, calendar
 * arithmetic); for display text prefer `formatDate` and friends.
 */
export class ZonedDateTime {
    readonly zone: string;
    private readonly ms: number;

    constructor(ms: number, zone: string) {
        this.ms = ms;
        this.zone = zone;
    }

    isValid(): boolean {
        return Number.isFinite(this.ms);
    }

    valueOf(): number {
        return this.ms;
    }

    toDate(): Date {
        return new Date(this.ms);
    }

    toISOString(): string {
        return new Date(this.ms).toISOString();
    }

    toString(): string {
        return this.isValid() ? this.format('YYYY-MM-DDTHH:mm:ssZ') : 'Invalid Date';
    }

    year(): number {
        return this.parts().year;
    }

    /** 0–11, as `Date#getMonth`. */
    month(): number {
        return this.parts().month - 1;
    }

    /** Day of the month, 1–31. */
    date(): number {
        return this.parts().day;
    }

    /** Day of the week, 0 (Sunday) – 6. */
    day(): number {
        const {year, month, day} = this.parts();
        return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    }

    hour(): number {
        return this.parts().hour;
    }

    minute(): number {
        return this.parts().minute;
    }

    second(): number {
        return this.parts().second;
    }

    /** Offset from UTC in minutes. */
    utcOffset(): number {
        return zoneOffset(this.ms, this.zone);
    }

    /** The same instant in another zone. */
    inZone(zone: string): ZonedDateTime {
        return new ZonedDateTime(this.ms, zone);
    }

    add(amount: number, unit: DurationUnit): ZonedDateTime {
        const exact = EXACT[unit];
        if (exact !== undefined) return new ZonedDateTime(this.ms + amount * exact, this.zone);
        const fields = {...this.parts(), millisecond: this.millisecond()};
        if (unit === 'day' || unit === 'week') {
            fields.day += amount * (unit === 'week' ? 7 : 1);
        } else {
            const months = fields.month - 1 + amount * (unit === 'year' ? 12 : 1);
            fields.year += Math.floor(months / 12);
            fields.month = (((months % 12) + 12) % 12) + 1;
            // The 31st plus one month is the last day of the next month, as in dayjs.
            fields.day = Math.min(
                fields.day,
                new Date(Date.UTC(fields.year, fields.month, 0)).getUTCDate(),
            );
        }
        return this.fromWall(fields);
    }

    subtract(amount: number, unit: DurationUnit): ZonedDateTime {
        return this.add(-amount, unit);
    }

    startOf(unit: StartUnit): ZonedDateTime {
        const {year, month, day} = this.parts();
        switch (unit) {
            case 'year':
                return this.fromWall({year, month: 1, day: 1, hour: 0, minute: 0, second: 0});
            case 'month':
                return this.fromWall({year, month, day: 1, hour: 0, minute: 0, second: 0});
            case 'day':
                return this.fromWall({year, month, day, hour: 0, minute: 0, second: 0});
            case 'hour': {
                // Arithmetic on the instant, not a wall time: in the repeated hour after a DST
                // change the wall time names two instants and would resolve to the first.
                const {minute, second} = this.parts();
                return new ZonedDateTime(
                    this.ms - minute * 60_000 - second * 1000 - this.millisecond(),
                    this.zone,
                );
            }
            case 'minute':
                return new ZonedDateTime(
                    this.ms - (((this.ms % 60_000) + 60_000) % 60_000),
                    this.zone,
                );
            case 'second':
                return new ZonedDateTime(this.ms - this.millisecond(), this.zone);
            default:
                throw new Error(`Unsupported unit ${String(unit)}`);
        }
    }

    /** The last millisecond of the unit. */
    endOf(unit: StartUnit): ZonedDateTime {
        return new ZonedDateTime(this.startOf(unit).add(1, unit).valueOf() - 1, this.zone);
    }

    /**
     * Numeric tokens `YYYY YY MM M DD D HH H hh h mm m ss s SSS A a Z ZZ d`; text in `[...]` is
     * literal. Month and weekday names come from `formatDate`, which follows the language.
     */
    format(pattern = 'YYYY-MM-DDTHH:mm:ssZ'): string {
        if (!this.isValid()) return 'Invalid Date';
        const {year, month, day, hour, minute, second} = this.parts();
        const hour12 = hour % 12 || 12;
        const values: Record<string, string> = {
            YYYY: pad(year, 4),
            YY: pad(year % 100),
            MM: pad(month),
            M: String(month),
            DD: pad(day),
            D: String(day),
            HH: pad(hour),
            H: String(hour),
            hh: pad(hour12),
            h: String(hour12),
            mm: pad(minute),
            m: String(minute),
            ss: pad(second),
            s: String(second),
            SSS: pad(this.millisecond(), 3),
            A: hour < 12 ? 'AM' : 'PM',
            a: hour < 12 ? 'am' : 'pm',
            Z: offsetText(this.utcOffset(), ':'),
            ZZ: offsetText(this.utcOffset(), ''),
            d: String(this.day()),
        };
        return pattern.replace(
            TOKENS,
            (token, literal: string | undefined) => literal ?? values[token],
        );
    }

    private parts() {
        return wallParts(this.ms, this.zone);
    }

    private millisecond() {
        return ((this.ms % 1000) + 1000) % 1000;
    }

    private fromWall(fields: Parameters<typeof wallTimeToInstant>[0]): ZonedDateTime {
        return new ZonedDateTime(wallTimeToInstant(fields, this.zone), this.zone);
    }
}

/**
 * The instant of `input` (default: now) on the wall clock of `zone` (default: the display zone
 * from `setTimeZone`). Unzoned date strings are read in that zone.
 */
export function dateTime(
    input: DateInput = Date.now(),
    zone: string = getTimeZone(),
): ZonedDateTime {
    return new ZonedDateTime(parseDateInput(input, zone), zone);
}
