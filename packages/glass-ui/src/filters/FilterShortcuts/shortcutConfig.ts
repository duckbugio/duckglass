type FilterValue = string | number | boolean | null | string[] | Record<string, string[]>;
/** The filters of a shortcut: field to value. */
export type Snapshot = Record<string, FilterValue>;
export type FilterShortcut = {id: string; name: string; filters: Snapshot};

type BuiltInShortcut<T extends Snapshot = Snapshot> = {
    name: string;
    filters: T;
};

/** A scope older clients still write to; its shortcuts mean the given fields implicitly. */
type LegacyShortcuts = {scope: readonly string[]; filters: Snapshot};

export type FilterShortcutConfig = {
    scope: readonly string[];
    legacy?: LegacyShortcuts;
    activeCount: number;
    builtInShortcuts: readonly BuiltInShortcut[];
    isCurrent: (filters: Snapshot) => boolean;
    current: Snapshot;
    apply: (saved: Snapshot) => boolean;
    reset: () => void;
};

function fingerprint(value: Snapshot[string]) {
    if (Array.isArray(value)) return JSON.stringify([...value].sort());
    if (value !== null && typeof value === 'object') {
        return JSON.stringify(
            Object.keys(value)
                .sort()
                .filter((key) => value[key].length)
                .map((key) => [key, [...value[key]].sort()]),
        );
    }
    return JSON.stringify(value);
}

function matchesType(
    value: Snapshot[string] | undefined,
    fallback: Snapshot[string],
    nullable: boolean,
) {
    if (value === undefined) return false;
    if (value === null) return nullable || fallback === null;
    if (fallback === null) return typeof value === 'number' || typeof value === 'boolean';
    if (Array.isArray(fallback)) return Array.isArray(value);
    if (typeof fallback === 'object')
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    return typeof value === typeof fallback;
}

export function filterShortcuts<T extends Snapshot>({
    scope,
    legacy,
    current,
    defaults,
    builtInShortcuts = [],
    facetByField = {},
    apply,
    reset,
    nullable = [],
}: {
    scope: readonly string[];
    legacy?: LegacyShortcuts;
    current: T;
    /** The first-visit view: Clear returns to it and only differences from it are highlighted. */
    defaults: NoInfer<T>;
    builtInShortcuts?: readonly BuiltInShortcut<NoInfer<T>>[];
    facetByField?: Readonly<Partial<Record<string, string>>>;
    apply: (filters: T) => void | boolean;
    reset?: () => void;
    nullable?: readonly string[];
}): FilterShortcutConfig {
    const fields = Object.keys(defaults);
    const fallback: Snapshot = defaults;
    const valueFor = (filters: Snapshot, key: string) =>
        Object.hasOwn(filters, key) ? filters[key] : fallback[key];
    const differs = (filters: Snapshot, key: string) =>
        fingerprint(current[key]) !== fingerprint(valueFor(filters, key));
    const activeFacets = fields
        .filter((key) => fingerprint(current[key]) !== fingerprint(defaults[key]))
        .map((key) => facetByField[key] ?? key);
    return {
        scope,
        legacy,
        current,
        builtInShortcuts,
        activeCount: new Set(activeFacets).size,
        isCurrent: (filters) => !fields.some((key) => differs(filters, key)),
        apply: (saved) => {
            const entries = fields.map((key) => [key, valueFor(saved, key)] as const);
            if (
                !entries.every(([key, value]) =>
                    matchesType(value, fallback[key], nullable.includes(key)),
                )
            )
                return false;
            return apply(Object.fromEntries(entries) as T) !== false;
        },
        reset: reset ?? (() => apply(defaults)),
    };
}
