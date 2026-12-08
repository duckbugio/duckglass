const MAX_FORMATTERS = 64;

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const numberFormatters = new Map<string, Intl.NumberFormat>();
const pluralRules = new Map<string, Intl.PluralRules>();
const relativeTimeFormatters = new Map<string, Intl.RelativeTimeFormat>();

/** Keeps at most 64 formatters per kind, dropping the oldest first. */
function cachedFormatter<T>(cache: Map<string, T>, key: string, create: () => T): T {
    const cached = cache.get(key);
    if (cached) return cached;
    const formatter = create();
    if (cache.size >= MAX_FORMATTERS) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, formatter);
    return formatter;
}

/** A shared `Intl.DateTimeFormat` for equal settings. */
export function getDateTimeFormatter(
    locale?: string | string[],
    options: Intl.DateTimeFormatOptions = {},
): Intl.DateTimeFormat {
    return cachedFormatter(
        dateFormatters,
        JSON.stringify([locale, options]),
        () => new Intl.DateTimeFormat(locale, options),
    );
}

/** A shared `Intl.NumberFormat` for equal settings. */
export function getNumberFormatter(
    locale?: string | string[],
    options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
    return cachedFormatter(
        numberFormatters,
        JSON.stringify([locale, options]),
        () => new Intl.NumberFormat(locale, options),
    );
}

/** Shared `Intl.PluralRules` for equal settings. */
export function getPluralRules(
    locale?: string | string[],
    options: Intl.PluralRulesOptions = {},
): Intl.PluralRules {
    return cachedFormatter(
        pluralRules,
        JSON.stringify([locale, options]),
        () => new Intl.PluralRules(locale, options),
    );
}

/** A shared `Intl.RelativeTimeFormat` for equal settings. */
export function getRelativeTimeFormatter(
    locale?: string | string[],
    options: Intl.RelativeTimeFormatOptions = {},
): Intl.RelativeTimeFormat {
    return cachedFormatter(
        relativeTimeFormatters,
        JSON.stringify([locale, options]),
        () => new Intl.RelativeTimeFormat(locale, options),
    );
}
