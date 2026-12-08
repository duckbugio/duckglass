import {getPluralRules} from './cache.js';
import {type Dictionary, type Message, type Params, formatMessage} from './format.js';

/** What `load` may resolve to: a dictionary, or a module whose default export is one. */
export type LoadedDictionary = Dictionary | {default: Dictionary};

export type IntlOptions<L extends string = string> = {
    /** Languages the app ships, the first is the default. */
    languages: readonly L[];
    /** Language used for keys the active language lacks; default: the first language. */
    fallback?: L;
    /** Loads one language's dictionary, usually as a chunk: `(lang) => import(`./${lang}.ts`)`. */
    load?: (language: L) => Promise<LoadedDictionary>;
    /** BCP 47 locale per language for dates and numbers (`{en: 'en-US'}`); default: the language. */
    locales?: Partial<Record<L, string>>;
};

export type GlassIntl = {
    readonly languages: readonly string[];
    readonly fallback: string;
    /** Adds an app dictionary (merged into earlier ones) and marks the language as loaded. */
    register(language: string, dictionary: Dictionary): void;
    /**
     * Adds a library's dictionary (the kit's `glass.*` keys). An app key of the same name wins,
     * and it does not mark the language as loaded.
     */
    registerDefaults(language: string, dictionary: Dictionary): void;
    /** Loads a language once; concurrent calls share one request. */
    prepare(language: string): Promise<void>;
    isLoaded(language: string): boolean;
    /** Switches to a loaded language; throws for one that has not been prepared. */
    setLanguage(language: string): void;
    getLanguage(): string;
    /** The BCP 47 locale of a language (default: the active one). */
    getLocale(language?: string): string;
    t(key: string, params?: Params): string;
    /** Whether the active language or the fallback has this key. */
    has(key: string): boolean;
    /** A count in its grammatical form: reads `key.one`, `.few`, `.many` or `.other`. */
    countText(key: string, count: number, params?: Params): string;
    /** Called after a language switch or a dictionary change. */
    subscribe(listener: () => void): () => void;
    /**
     * Grows by one on every language switch or dictionary change: a snapshot for
     * `useSyncExternalStore`, so a lazy chunk's `registerDefaults` re-renders its readers.
     */
    getRevision(): number;
};

const isModule = (value: LoadedDictionary): value is {default: Dictionary} =>
    Object.prototype.toString.call(value) === '[object Module]' ||
    (Object.keys(value).length === 1 &&
        Object.hasOwn(value, 'default') &&
        typeof value.default === 'object');

class Registry implements GlassIntl {
    languages: readonly string[] = [];
    fallback = 'en';
    private language = 'en';
    private load?: (language: string) => Promise<LoadedDictionary>;
    private locales: Record<string, string> = {};
    private readonly app = new Map<string, Dictionary>();
    private readonly defaults = new Map<string, Dictionary>();
    private readonly loaded = new Set<string>();
    private readonly pending = new Map<string, Promise<void>>();
    private readonly listeners = new Set<() => void>();
    private revision = 0;

    configure<L extends string>(options: IntlOptions<L>) {
        if (options.languages.length === 0)
            throw new Error('createIntl needs at least one language');
        this.languages = [...options.languages];
        this.fallback = options.fallback ?? options.languages[0];
        this.load = options.load as ((language: string) => Promise<LoadedDictionary>) | undefined;
        this.locales = {...(options.locales as Record<string, string> | undefined)};
        // Without a loader there is nothing to wait for: every configured language can be set
        // (an app that only uses the libraries' default strings).
        if (!this.load) options.languages.forEach((language) => this.loaded.add(language));
        if (!this.loaded.has(this.language)) this.language = this.fallback;
        this.notify();
    }

    register(language: string, dictionary: Dictionary) {
        this.app.set(language, {...this.app.get(language), ...dictionary});
        this.loaded.add(language);
        this.notify();
    }

    registerDefaults(language: string, dictionary: Dictionary) {
        this.defaults.set(language, {...this.defaults.get(language), ...dictionary});
        this.notify();
    }

    prepare(language: string): Promise<void> {
        if (this.loaded.has(language)) return Promise.resolve();
        const existing = this.pending.get(language);
        if (existing) return existing;
        const {load} = this;
        if (!load) return Promise.reject(new Error(`Language ${language} has no loader`));
        const promise = load(language)
            .then((loaded) => this.register(language, isModule(loaded) ? loaded.default : loaded))
            .finally(() => this.pending.delete(language));
        this.pending.set(language, promise);
        return promise;
    }

    isLoaded(language: string) {
        return this.loaded.has(language);
    }

    setLanguage(language: string) {
        if (!this.loaded.has(language)) throw new Error(`Language ${language} has not been loaded`);
        if (this.language === language) return;
        this.language = language;
        this.notify();
    }

    getLanguage() {
        return this.language;
    }

    getLocale(language = this.language) {
        return this.locales[language] ?? language;
    }

    t = (key: string, params?: Params): string => {
        const text = formatMessage(this.language, key, params, this.lookup);
        if (text !== undefined || this.fallback === this.language) return text ?? key;
        return formatMessage(this.fallback, key, params, this.lookup) ?? key;
    };

    has = (key: string): boolean =>
        this.lookup(this.language, key) !== undefined ||
        this.lookup(this.fallback, key) !== undefined;

    countText = (key: string, count: number, params: Params = {}): string => {
        const form = `${key}.${getPluralRules(this.language).select(count)}`;
        return this.t(this.has(form) ? form : `${key}.other`, {count, ...params});
    };

    getRevision() {
        return this.revision;
    }

    subscribe(listener: () => void) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    private readonly lookup = (language: string, key: string): Message | undefined => {
        const own = this.app.get(language);
        if (own && Object.hasOwn(own, key)) return own[key];
        const library = this.defaults.get(language);
        return library && Object.hasOwn(library, key) ? library[key] : undefined;
    };

    private notify() {
        this.revision += 1;
        this.listeners.forEach((listener) => listener());
    }
}

// One registry per page even when two copies of this package are loaded (a linked checkout
// beside an installed one): the kit and the app must share their dictionaries and language.
const REGISTRY = Symbol.for('duckglass.intl');
const registry: Registry = ((globalThis as Record<symbol, Registry | undefined>)[REGISTRY] ??=
    new Registry());

/**
 * Configures the one registry of the app and returns it. The kit registers its `glass.*` keys
 * into the same registry, so call this once at startup; a second call reconfigures it and keeps
 * every registered dictionary.
 */
export function createIntl<L extends string>(options: IntlOptions<L>): GlassIntl {
    registry.configure(options);
    return registry;
}

/** The registry `createIntl` configures; usable before it, with English as the language. */
export const intl: GlassIntl = registry;

export const t = (key: string, params?: Params): string => registry.t(key, params);
export const countText = (key: string, count: number, params?: Params): string =>
    registry.countText(key, count, params);
export const hasTranslation = (key: string): boolean => registry.has(key);
export const getLanguage = (): string => registry.getLanguage();
export const getLocale = (language?: string): string => registry.getLocale(language);
