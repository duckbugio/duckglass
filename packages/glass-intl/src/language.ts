/** The supported language of a locale or tag (`pt_BR` → `pt`), or `undefined`. */
export function parseLanguage<L extends string>(
    value: string | null | undefined,
    languages: readonly L[],
): L | undefined {
    const language = value?.toLowerCase().split(/[-_]/)[0];
    return languages.find((supported) => supported === language);
}

/** The supported language of a locale or tag, else `fallback`. */
export function normalizeLanguage<L extends string>(
    value: string | null | undefined,
    languages: readonly L[],
    fallback: L,
): L {
    return parseLanguage(value, languages) ?? fallback;
}

/** The supported language of the browser (`navigator.language`), else `fallback`. */
export function detectBrowserLanguage<L extends string>(languages: readonly L[], fallback: L): L {
    if (typeof navigator === 'undefined') return fallback;
    return normalizeLanguage(navigator.language, languages, fallback);
}
