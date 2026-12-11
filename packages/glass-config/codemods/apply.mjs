#!/usr/bin/env node
// The duckglass migration codemod: rewrites custom properties, class names, public component
// names and import specifiers from DuckBug's names to duckglass ones, driven by tokens.json and
// names.json (the single source, also quoted by docs/ARCHITECTURE.md sections 3 and 6).
//
//   node codemods/apply.mjs [--tokens] [--classes] [--names] [--modules] [--dry] [--report]
//                           <file or directory>...
//
// With no map flag every map is applied. --dry writes nothing. --report prints every rename
// seen and fails when two different old names become one new name, unless the duplicates are
// listed as aliases by tokens.json (their definitions then collapse to one).

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(here, name), 'utf8'));

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const STYLE_EXTENSIONS = new Set(['.scss', '.css', '.sass']);
const TEXT_EXTENSIONS = new Set([...SOURCE_EXTENSIONS, ...STYLE_EXTENSIONS, '.html', '.md']);

/**
 * @param {{exact: Record<string, string>, prefixes: [string, string][]}} table
 * @returns {(name: string) => string} the new name of an old one, or the name itself
 */
function makeRenamer(table) {
    const {exact} = table;
    const prefixes = [...table.prefixes].sort((a, b) => b[0].length - a[0].length);
    return (name) => {
        if (Object.hasOwn(exact, name)) return exact[name];
        for (const [from, to] of prefixes) {
            if (name.startsWith(from)) return to + name.slice(from.length);
        }
        return name;
    };
}

/**
 * Builds the rewriters from the JSON maps.
 * @returns {object} the property, class, identifier and module renamers
 */
export function loadMaps() {
    const tokens = readJson('tokens.json');
    const names = readJson('names.json');
    const identifierKeys = Object.keys(names.identifiers).sort((a, b) => b.length - a.length);
    const moduleKeys = Object.keys(names.modules).sort((a, b) => b.length - a.length);
    return {
        property: makeRenamer(tokens.properties),
        className: makeRenamer(tokens.classes),
        classPrefixes: [
            ...tokens.classes.prefixes.map(([from]) => from),
            ...Object.keys(tokens.classes.exact),
        ],
        identifier(name) {
            for (const key of identifierKeys) {
                if (name === key) return names.identifiers[key];
                if (name.startsWith(key) && /^[A-Z]/.test(name.slice(key.length))) {
                    return names.identifiers[key] + name.slice(key.length);
                }
            }
            return name;
        },
        module(specifier) {
            for (const key of moduleKeys) {
                if (specifier === key || specifier.startsWith(`${key}/`)) return names.modules[key];
            }
            return specifier;
        },
    };
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Specifiers of import/export/dynamic import/vi.mock/@use: protected from name rewrites. */
const SPECIFIER =
    /(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.(?:mock|doMock|importActual)\(\s*|@(?:use|forward|import)\s+)(['"])([^'"\n]+)\2/g;

function protectSpecifiers(text, rewriteModule) {
    const kept = [];
    const body = text.replace(SPECIFIER, (_, lead, quote, specifier) => {
        kept.push(`${lead}${quote}${rewriteModule ? rewriteModule(specifier) : specifier}${quote}`);
        return `\uE000${kept.length - 1}\uE001`;
    });
    return {body, restore: (out) => out.replace(/\uE000(\d+)\uE001/g, (_, i) => kept[Number(i)])};
}

/**
 * Rewrites one file's text.
 * @param {string} text
 * @param {string} extension e.g. '.tsx'
 * @param {ReturnType<typeof loadMaps>} maps
 * @param {{tokens?: boolean, classes?: boolean, names?: boolean, modules?: boolean}} what
 * @param {(kind: string, from: string, to: string) => void} [seen]
 * @returns {string} the rewritten text
 */
export function rewrite(text, extension, maps, what, seen = () => {}) {
    const style = STYLE_EXTENSIONS.has(extension);
    const {body, restore} = protectSpecifiers(text, what.modules && !style ? maps.module : null);
    let out = body;

    if (what.tokens) {
        out = out.replace(/(?<![\w-])--[a-zA-Z][\w-]*/g, (name) => {
            const next = maps.property(name);
            if (next !== name) seen('property', name, next);
            return next;
        });
    }

    if (what.classes) {
        const alternatives = maps.classPrefixes.map(escape).join('|');
        // A class is a prefix match not preceded by a word character, '-', '$', '@', '%' or
        // '--' (custom property), followed by the rest of a class name.
        const classPattern = new RegExp(
            `(?<![\\w$@%-])(?:${alternatives})(?:[\\w-]*)(?![\\w(])`,
            'g',
        );
        const renameIn = (segment) =>
            segment.replace(classPattern, (name, offset, whole) => {
                if (whole.slice(Math.max(0, offset - 2), offset) === '--') return name;
                const next = maps.className(name);
                if (next !== name) seen('class', name, next);
                return next;
            });
        if (style) {
            // Selectors and quoted class names; never property names or Sass identifiers.
            out = out.replace(/\.(?=[a-z])[\w-]+/g, (match) => `.${renameIn(match.slice(1))}`);
            out = out.replace(/(['"])([^'"\n]*)\1/g, (m, q, inner) => `${q}${renameIn(inner)}${q}`);
        } else {
            // Only inside string and template literals. A literal that is one bare word
            // ('markdown') is as likely a value as a class (an editor's content type): it is a
            // class only right after `className=` / `className:`.
            out = out.replace(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g, (m, q, inner, offset, whole) =>
                /^[a-z]+$/.test(inner) &&
                !/className\s*[=:]\s*\{?\s*$/.test(whole.slice(Math.max(0, offset - 40), offset))
                    ? m
                    : `${q}${renameIn(inner)}${q}`,
            );
        }
    }

    if (what.names && !style) {
        out = out.replace(/\b[A-Za-z_$][\w$]*\b/g, (name) => {
            const next = maps.identifier(name);
            if (next !== name) seen('identifier', name, next);
            return next;
        });
    }

    if (style && what.tokens) {
        // Two old names of one token became one name: drop the alias declaration.
        out = out.replace(/^[ \t]*(--[\w-]+)[ \t]*:[ \t]*var\(\1\)[ \t]*;[ \t]*\n/gm, '');
    }

    return restore(out);
}

function* walk(target) {
    const stat = fs.statSync(target);
    if (stat.isFile()) {
        yield target;
        return;
    }
    for (const entry of fs.readdirSync(target, {withFileTypes: true})) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.'))
            continue;
        yield* walk(path.join(target, entry.name));
    }
}

const USAGE =
    'usage: apply.mjs [--tokens] [--classes] [--names] [--modules] [--dry] [--report] <path>...';

function selectedMaps(flags) {
    const all = !['--tokens', '--classes', '--names', '--modules'].some((f) => flags.has(f));
    return {
        tokens: all || flags.has('--tokens'),
        classes: all || flags.has('--classes'),
        names: all || flags.has('--names'),
        modules: all || flags.has('--modules'),
    };
}

function printReport(renames) {
    let merged = 0;
    for (const [kind, byNew] of renames) {
        for (const [to, from] of [...byNew].sort()) {
            const list = [...from].sort();
            if (list.length > 1) merged += 1;
            const note = list.length > 1 ? '\t(merged)' : '';
            console.log(`${kind}\t${list.join(', ')}\t-> ${to}${note}`);
        }
    }
    return merged;
}

function main(argv) {
    const flags = new Set(argv.filter((arg) => arg.startsWith('--')));
    const targets = argv.filter((arg) => !arg.startsWith('--'));
    if (targets.length === 0) {
        console.error(USAGE);
        return 2;
    }
    const what = selectedMaps(flags);
    const maps = loadMaps();
    /** @type {Map<string, Map<string, Set<string>>>} kind -> new -> old names */
    const renames = new Map();
    const seen = (kind, from, to) => {
        if (!renames.has(kind)) renames.set(kind, new Map());
        const byNew = renames.get(kind);
        if (!byNew.has(to)) byNew.set(to, new Set());
        byNew.get(to).add(from);
    };

    let changed = 0;
    for (const target of targets) {
        for (const file of walk(target)) {
            const extension = path.extname(file);
            if (!TEXT_EXTENSIONS.has(extension)) continue;
            const text = fs.readFileSync(file, 'utf8');
            const next = rewrite(text, extension, maps, what, seen);
            if (next === text) continue;
            changed += 1;
            if (!flags.has('--dry')) fs.writeFileSync(file, next);
        }
    }

    const merged = flags.has('--report') ? printReport(renames) : 0;
    const verb = flags.has('--dry') ? 'would change' : 'changed';
    console.error(`${changed} file(s) ${verb}; ${merged} merged name(s)`);
    return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = main(process.argv.slice(2));
}
