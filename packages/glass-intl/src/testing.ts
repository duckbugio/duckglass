import type {Dictionary, Message} from './format.js';

export type ParityIssue = {
    language: string;
    key: string;
    problem: 'missing' | 'extra' | 'empty' | 'params';
};

export type ParityOptions = {
    /** The language every other one is compared with; default: the first one. */
    reference?: string;
    /**
     * Keys a language may add or omit (extra plural forms such as `.few` and `.many` are always
     * allowed); `true` skips a key.
     */
    ignore?: (language: string, key: string) => boolean;
};

const PLACEHOLDER = /\{\{.*?\}\}|\$?\{[^{}]+\}/g;
const PLURAL_FORM = /\.(zero|one|two|few|many|other)$/;

const texts = (message: Message): string[] =>
    typeof message === 'string' ? [message] : Object.values(message).map(String);

const placeholders = (message: Message) =>
    [...new Set(texts(message).flatMap((text) => text.match(PLACEHOLDER) ?? []))].sort();

const same = (a: string[], b: string[]) =>
    a.length === b.length && a.every((item, i) => item === b[i]);

/**
 * Compares an app's dictionaries with the reference language: every key present, no unknown key,
 * no empty translation of a non-empty text, the same `{{params}}` and `$t{}` references. Returns
 * the differences; a test asserts the list is empty.
 */
const isBlank = (message: Message) => texts(message).every((text) => !text.trim());

function compare(message: Message, translated: Message | undefined) {
    if (translated === undefined) return 'missing';
    if (!isBlank(message) && isBlank(translated)) return 'empty';
    if (!same(placeholders(translated), placeholders(message))) return 'params';
    return undefined;
}

const isExtraPluralForm = (key: string, base: Dictionary) =>
    PLURAL_FORM.test(key) && Object.hasOwn(base, key.replace(PLURAL_FORM, '.other'));

/**
 * Compares an app's dictionaries with the reference language: every key present, no unknown key,
 * no empty translation of a non-empty text, the same `{{params}}` and `$t{}` references. Returns
 * the differences; a test asserts the list is empty.
 */
export function checkParity(
    dictionaries: Record<string, Dictionary>,
    {reference = Object.keys(dictionaries)[0], ignore = () => false}: ParityOptions = {},
): ParityIssue[] {
    const base = dictionaries[reference] ?? {};
    const issues: ParityIssue[] = [];
    for (const [language, dictionary] of Object.entries(dictionaries)) {
        if (language === reference) continue;
        for (const [key, message] of Object.entries(base)) {
            const problem = ignore(language, key) ? undefined : compare(message, dictionary[key]);
            if (problem) issues.push({language, key, problem});
        }
        for (const key of Object.keys(dictionary)) {
            if (Object.hasOwn(base, key) || ignore(language, key) || isExtraPluralForm(key, base))
                continue;
            issues.push({language, key, problem: 'extra'});
        }
    }
    return issues;
}
