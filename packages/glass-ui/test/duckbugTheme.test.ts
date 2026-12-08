import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import scss from 'postcss-scss';
import {describe, expect, it} from 'vitest';

// glass-config/codemods/duckbug-theme.scss restores DuckBug's literal palette over the kit's
// accent-derived tokens (step 7 of the migration). A token the kit derives from the accent and
// the sheet does not restore would shift DuckBug's colours unnoticed.

const root = join(import.meta.dirname, '..');
const sheet = join(root, '../glass-config/codemods/duckbug-theme.scss');

const listScss = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return listScss(path);
        return name.endsWith('.scss') ? [path] : [];
    });

const declared = (code: string, pick: (prop: string, value: string) => boolean) => {
    const props = new Set<string>();
    scss.parse(code).walkDecls((decl) => {
        if (pick(decl.prop, decl.value)) props.add(decl.prop);
    });
    return props;
};

describe('DuckBug theme sheet', () => {
    it('restores every token the kit mixes from the accent', () => {
        const derived = new Set(
            listScss(join(root, 'src')).flatMap((file) => [
                ...declared(
                    readFileSync(file, 'utf8'),
                    (prop, value) =>
                        prop.startsWith('--') &&
                        prop !== '--dg-accent-tone' &&
                        value.includes('--dg-accent-tone'),
                ),
            ]),
        );
        const restored = declared(readFileSync(sheet, 'utf8'), (prop) => prop.startsWith('--'));
        expect(derived.size).toBeGreaterThan(50);
        expect([...derived].filter((prop) => !restored.has(prop)).sort()).toEqual([]);
        // The sheet restores literals: it never mixes from the accent itself.
        const mixed = declared(readFileSync(sheet, 'utf8'), (_, value) =>
            /color-mix|--dg-accent-tone/.test(value),
        );
        expect([...mixed]).toEqual([]);
    });
});
