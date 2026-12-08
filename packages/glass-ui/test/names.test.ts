import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import scss from 'postcss-scss';
import {describe, expect, it} from 'vitest';

// Every class and custom property the kit names is its own (`dg-`, `--dg-`), so an app's
// names can never collide with the kit's and no product name survives the extraction.
// The allowlist holds names that are not the kit's to prefix.

const root = join(import.meta.dirname, '..');

/** Names that are not the kit's to prefix. */
const CLASS_ALLOW = new Set<string>([
    // The autofill trap's input name, not a class.
    'prevent_autofill',
]);

const PROPERTY_ALLOW = new Set<string>([
    // The scroll-bar width a body scroll lock (react-remove-scroll) publishes; read with a 0px
    // fallback, never declared by the kit.
    '--removed-body-scroll-bar-size',
]);

function listFiles(dir: string, pattern: RegExp): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return listFiles(path, pattern);
        return pattern.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
}

const CLASS = /\.(-?[_a-zA-Z][\w-]*)/g;
const PROPERTY = /(?<![\w}-])--[a-zA-Z][\w-]*/g;

function scssNames(file: string) {
    const classes: string[] = [];
    const properties: string[] = [];
    scss.parse(readFileSync(file, 'utf8')).walk((node) => {
        if (node.type === 'rule') {
            // Strip attribute selectors and strings, then read the classes.
            const selector = node.selector.replace(/\[[^\]]*\]/g, '').replace(/(['"]).*?\1/g, '');
            for (const [, name] of selector.matchAll(CLASS)) {
                if (!/^\d/.test(name)) classes.push(name);
            }
        }
        if (node.type === 'decl') {
            for (const [name] of `${node.prop} ${node.value}`.matchAll(PROPERTY))
                properties.push(name);
        }
        if (node.type === 'atrule' && node.name === 'property') properties.push(node.params.trim());
    });
    return {classes, properties};
}

/** String literals of a TS file (quotes and template chunks; good enough for names). */
const literals = (code: string) =>
    [...code.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((match) => match[2]);

const BEM = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9-]+|--[a-z0-9-]+|_[a-z0-9-]+)$/;

const SELECTOR_CALL =
    /\b(?:querySelector(?:All)?|closest|matches)(?:<[^>()]*>)?\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;

function tsNames(file: string) {
    const code = readFileSync(file, 'utf8');
    const classes: string[] = [];
    const properties: string[] = [];
    for (const text of literals(code)) {
        for (const [name] of text.matchAll(PROPERTY)) properties.push(name);
        // Class lists: every word that looks like a BEM class.
        for (const word of text.split(/\s+/)) if (BEM.test(word)) classes.push(word);
    }
    for (const [, , selector] of code.matchAll(SELECTOR_CALL)) {
        const bare = selector.replace(/\[[^\]]*\]/g, '').replace(/\$\{[^}]*\}/g, '');
        for (const [, name] of bare.matchAll(CLASS)) classes.push(name);
    }
    return {classes, properties};
}

describe('kit names', () => {
    it('names only dg- classes and --dg- custom properties', () => {
        const offenders = new Set<string>();
        for (const file of listFiles(join(root, 'src'), /\.(scss|tsx?)$/)) {
            const {classes, properties} = file.endsWith('.scss') ? scssNames(file) : tsNames(file);
            // A CSS module's classes are local: the bundler renames them.
            if (file.endsWith('.module.scss')) classes.length = 0;
            const where = relative(root, file);
            for (const name of classes) {
                if (!name.startsWith('dg-') && !CLASS_ALLOW.has(name))
                    offenders.add(`${where}: .${name}`);
            }
            for (const name of properties) {
                if (!name.startsWith('--dg-') && !PROPERTY_ALLOW.has(name))
                    offenders.add(`${where}: ${name}`);
            }
        }
        expect([...offenders].sort()).toEqual([]);
    });
});
