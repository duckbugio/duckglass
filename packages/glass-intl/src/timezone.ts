import {getDateTimeFormatter} from './cache.js';

const MINUTE = 60_000;
const SECOND = 1000;

/** The device's IANA time zone, or `undefined` when the runtime cannot tell. */
export function guessTimeZone(): string | undefined {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
    } catch {
        return undefined;
    }
}

/** Whether `Intl` accepts this IANA name (`UTC`, `Europe/Berlin`). */
export function isValidTimeZone(zone: string | null | undefined): zone is string {
    if (!zone) return false;
    try {
        getDateTimeFormatter('en-US', {timeZone: zone});
        return true;
    } catch {
        return false;
    }
}

/** Every IANA zone the runtime knows, sorted, with `UTC` included. */
export function listTimeZones(): string[] {
    const zones = Intl.supportedValuesOf('timeZone');
    return zones.includes('UTC') ? [...zones] : ['UTC', ...zones];
}

type WallParts = {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
};

const partsFormatter = (zone: string) =>
    getDateTimeFormatter('en-US', {
        timeZone: zone,
        hourCycle: 'h23',
        era: 'short',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
    });

/** Calendar fields of an instant on the wall clock of a zone (month 1–12). */
export function wallParts(ms: number, zone: string): WallParts {
    const parts: Record<string, string> = {};
    for (const part of partsFormatter(zone).formatToParts(ms)) parts[part.type] = part.value;
    const year = Number(parts.year);
    return {
        // `en-US` writes years before 1 AD as positive numbers with era "BC".
        year: parts.era === 'BC' || parts.era === 'B' ? 1 - year : year,
        month: Number(parts.month),
        day: Number(parts.day),
        hour: Number(parts.hour) % 24,
        minute: Number(parts.minute),
        second: Number(parts.second),
    };
}

const utcOf = ({year, month, day, hour, minute, second}: WallParts) => {
    const ms = Date.UTC(year, month - 1, day, hour, minute, second);
    if (year < 0 || year > 99) return ms;
    // Date.UTC reads years 0–99 as 1900–1999.
    const date = new Date(ms);
    date.setUTCFullYear(date.getUTCFullYear() - 1900);
    return date.getTime();
};

/** The zone's offset from UTC at an instant, in minutes (`+180` for Moscow). */
export function zoneOffset(ms: number, zone: string): number {
    const whole = Math.floor(ms / SECOND) * SECOND;
    return Math.round((utcOf(wallParts(whole, zone)) - whole) / MINUTE);
}

const DAY = 86_400_000;

/**
 * The instant at which a zone's wall clock shows these fields. A time skipped by a DST jump moves
 * forward by the jump; a repeated time resolves to its first occurrence.
 */
export function wallTimeToInstant(
    fields: WallParts & {millisecond?: number},
    zone: string,
): number {
    const local = utcOf(fields);
    const before = local - zoneOffset(local - DAY, zone) * MINUTE;
    const after = local - zoneOffset(local + DAY, zone) * MINUTE;
    const shows = (ms: number) => utcOf(wallParts(ms, zone)) === local;
    const candidates = [before, after].filter(shows);
    const instant = candidates.length ? Math.min(...candidates) : before;
    return instant + (fields.millisecond ?? 0);
}

// The zone dates and times are shown in. Apps set it from the user's profile; default: the device.
// Shared through globalThis, like the dictionary registry, so two loaded copies agree.
type ZoneState = {zone: string; listeners: Set<() => void>};
const ZONE = Symbol.for('duckglass.timeZone');
const state: ZoneState = ((globalThis as Record<symbol, ZoneState | undefined>)[ZONE] ??= {
    zone: guessTimeZone() ?? 'UTC',
    listeners: new Set(),
});

/** The zone dates and times are shown in. */
export const getTimeZone = (): string => state.zone;

/** Changes the display zone; an unknown name selects `UTC`. */
export function setTimeZone(zone: string | null | undefined): void {
    const next = isValidTimeZone(zone) ? zone : 'UTC';
    if (next === state.zone) return;
    state.zone = next;
    state.listeners.forEach((listener) => listener());
}

/** Called after the display zone changes. */
export function subscribeTimeZone(listener: () => void): () => void {
    state.listeners.add(listener);
    return () => {
        state.listeners.delete(listener);
    };
}
