import {getPluralRules} from './cache.js';

/** Plural forms of one message, chosen with `Intl.PluralRules` by the `count` parameter. */
export type PluralMessage = Partial<Record<Intl.LDMLPluralRule, string>>;

/**
 * A dictionary value: a string with `{{param}}` placeholders and `$t{key}` references, plural
 * forms, or the legacy `[one, few, many, none?]` tuple.
 */
export type Message = string | PluralMessage | readonly string[];

export type Dictionary = Record<string, Message>;

export type Params = Record<string, unknown>;

/** Reads a message of one language, or `undefined` when the language has no such key. */
export type Lookup = (language: string, key: string) => Message | undefined;

const PARAM = /{{(.*?)}}/g;
const REFERENCE = /\$t{([^}]+)}/g;
const KEYSET = 'ui';
const KEYSET_SEPARATOR = '::';
const MAX_NESTING_DEPTH = 1;

/** Replaces `{{name}}` with own parameters; unknown placeholders stay as written. */
export function replaceParams(text: string, params: Params): string {
    return text.replace(PARAM, (all, name: string) =>
        name && Object.hasOwn(params, name) ? `${params[name] as string}` : all,
    );
}

const hasReference = (text: string) => new RegExp(REFERENCE.source).test(text);

const pluralValues = (value: Exclude<Message, string>): string[] =>
    Array.isArray(value) ? [...value] : Object.values(value as PluralMessage).map(String);

// The legacy tuple predates Intl plural rules: index 0 one, 1 few, 2 many, 3 none. Only English
// and Russian rules exist for it; every other language uses the English ones.
const LEGACY = {one: 0, few: 1, many: 2, none: 3} as const;

function legacyForm(language: string, count: number): number {
    if (count === 0) return LEGACY.none;
    if (language !== 'ru') return count === 1 || count === -1 ? LEGACY.one : LEGACY.many;
    const last = Math.abs(count % 10);
    const lastTwo = Math.abs(count % 100);
    if (last === 1 && lastTwo !== 11) return LEGACY.one;
    if (last > 1 && last < 5 && (lastTwo < 10 || lastTwo > 20)) return LEGACY.few;
    return LEGACY.many;
}

// Gravity picks forms with `||`: an empty form counts as missing.
const filled = (text: string | undefined) => (text === '' ? undefined : text);

function pluralText(value: Exclude<Message, string>, count: number, language: string, key: string) {
    if (Array.isArray(value)) {
        if (value.length < 3) return key;
        return filled(value[legacyForm(language, count)]) ?? filled(value[LEGACY.many]) ?? key;
    }
    const forms = value as PluralMessage;
    if (forms.zero && count === 0) return forms.zero;
    const form = getPluralRules(language).select(count);
    if (form === 'other' && forms.other === undefined)
        return filled(forms.many) ?? filled(forms.few) ?? key;
    return filled(forms[form]) ?? filled(forms.other) ?? key;
}

function resolveReferences(text: string, language: string, lookup: Lookup, depth: number) {
    let failed = false;
    const result = text.replace(REFERENCE, (_all, reference: string) => {
        if (failed) return '';
        if (depth + 1 > MAX_NESTING_DEPTH) {
            failed = true;
            return '';
        }
        const parts = reference.split(KEYSET_SEPARATOR);
        const [keyset, key] = parts.length > 1 ? [parts[0], parts[1]] : [KEYSET, reference];
        const nested =
            key && keyset === KEYSET
                ? formatMessage(language, key, undefined, lookup, depth + 1)
                : undefined;
        if (nested === undefined) failed = true;
        return nested ?? '';
    });
    return failed ? undefined : result;
}

/**
 * Formats one key in one language, or returns `undefined` when the language cannot produce it
 * (missing key, missing `count` for plural forms, a broken or too deep `$t{}` reference), so the
 * caller can try the fallback language. Same results as `@gravity-ui/i18n` 1.x.
 */
export function formatMessage(
    language: string,
    key: string,
    params: Params | undefined,
    lookup: Lookup,
    depth = 0,
): string | undefined {
    const value = lookup(language, key);
    if (value === undefined) return undefined;
    let text: string;
    if (typeof value === 'string') {
        text = value;
    } else {
        if (depth > 0 || pluralValues(value).some(hasReference)) return undefined;
        const count = Number(params?.count);
        if (Number.isNaN(count)) return undefined;
        text = pluralText(value, count, language, key);
    }
    if (params) text = replaceParams(text, params);
    return resolveReferences(text, language, lookup, depth);
}
