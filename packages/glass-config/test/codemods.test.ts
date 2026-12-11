import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

import {describe, expect, it} from 'vitest';

// @ts-expect-error: the codemod is plain JavaScript without declarations.
import {loadMaps, rewrite} from '../codemods/apply.mjs';

type Maps = ReturnType<typeof loadMaps>;
const all = {tokens: true, classes: true, names: true, modules: true};
const run = (text: string, extension: string) =>
    (rewrite as (t: string, e: string, m: Maps, w: typeof all) => string)(
        text,
        extension,
        (loadMaps as () => Maps)(),
        all,
    );

describe('migration codemod', () => {
    it('renames tokens by the section 6 table and drops collapsed aliases', () => {
        const scss = [
            '.db-root {',
            '    --db-text: #111;',
            '    --g-color-text-primary: var(--db-text);',
            '    color: var(--g-color-text-brand);',
            '    padding: var(--db-space-2) var(--workspace-page-inset);',
            '    border-color: var(--g-color-line-brand);',
            '    background: var(--g-color-private-brand-550-solid);',
            '    cursor: var(--app-action-cursor);',
            '    min-height: var(--app-mobile-control-min-hit);',
            '    inset: var(--app-safe-top) var(--workspace-safe-left);',
            '}',
            '',
        ].join('\n');
        expect(run(scss, '.scss')).toBe(
            [
                '.dg-root {',
                '    --dg-text-primary: #111;',
                '    color: var(--dg-text-accent);',
                '    padding: var(--dg-space-2) var(--dg-page-inset);',
                '    border-color: var(--dg-accent-line);',
                '    background: var(--dg-accent-550-solid);',
                '    cursor: var(--dg-cursor-action);',
                '    min-height: var(--dg-min-hit);',
                '    inset: var(--dg-safe-top) var(--dg-safe-left);',
                '}',
                '',
            ].join('\n'),
        );
    });

    it('renames classes in selectors and string literals, not in other code', () => {
        expect(run('.workspace-detail-layer__body:not(.sheet-group) {}\n', '.scss')).toBe(
            '.dg-detail-sheet__body:not(.dg-sheet-group) {}\n',
        );
        expect(
            run(
                "const c = cn('db-field', `workspace-page ${x}`, 'g-root'); const db = 1;\n",
                '.tsx',
            ),
        ).toBe("const c = cn('dg-field', `dg-page ${x}`, 'dg-root'); const db = 1;\n");
    });

    it('leaves a bare-word literal alone unless it is a className', () => {
        expect(run("editor.setContent(text, {contentType: 'markdown'});\n", '.tsx')).toBe(
            "editor.setContent(text, {contentType: 'markdown'});\n",
        );
        expect(run('<div className="markdown" />\n', '.tsx')).toBe(
            '<div className="dg-markdown" />\n',
        );
        expect(run("cn('markdown-body')\n", '.tsx')).toBe("cn('dg-markdown-body')\n");
    });

    it('leaves paths, parameters, file names and prose that share words with classes', () => {
        const code = [
            "fetch('/me/filter-shortcuts');",
            "params.set('section-header', id);",
            "fixture('workspace-filters.spec.ts');",
            "const type = 'text/markdown';",
            "describe('markdown serialization', () => {});",
            "screenshot('test-results/sheet-open.png');",
            '',
        ].join('\n');
        expect(run(code, '.ts')).toBe(code);
        expect(run('# Markdown\n\nThe `markdown` class.\n', '.md')).toBe(
            '# Markdown\n\nThe `markdown` class.\n',
        );
    });

    it('renames a class after a dot in a selector and in a class list API', () => {
        expect(run("row.closest('.sheet-group > .markdown')", '.ts')).toBe(
            "row.closest('.dg-sheet-group > .dg-markdown')",
        );
        expect(run("node.classList.add('markdown-body')", '.ts')).toBe(
            "node.classList.add('dg-markdown-body')",
        );
    });

    it('keeps the class context to its own attribute or open call', () => {
        const cases: Array<[string, string]> = [
            [
                '<Editor className="x" mode="markdown" />',
                '<Editor className="x" mode="markdown" />',
            ],
            [
                '<div className={cn(a, b)} title="markdown" />',
                '<div className={cn(a, b)} title="markdown" />',
            ],
            ["cn(\n  'db-a',\n  on && 'markdown',\n)", "cn(\n  'dg-a',\n  on && 'dg-markdown',\n)"],
            ['<div wrapperClassName="markdown" />', '<div wrapperClassName="dg-markdown" />'],
        ];
        for (const [from, to] of cases) expect(run(from, '.tsx')).toBe(to);
    });

    it('reads template interpolations as code, and extensions as file names', () => {
        expect(run('const c = `db-card ${item.markdown ? "on" : ""}`;', '.tsx')).toBe(
            'const c = `dg-card ${item.markdown ? "on" : ""}`;',
        );
        expect(run("<div className={`row ${on ? 'markdown' : ''}`} />", '.tsx')).toBe(
            "<div className={`row ${on ? 'dg-markdown' : ''}`} />",
        );
        expect(run('<input accept=".markdown,.md" />', '.tsx')).toBe(
            '<input accept=".markdown,.md" />',
        );
    });

    it('renames anywhere only the old kit namespaces, not every prefix', () => {
        const code = "params.set('workspace-id', v); localStorage.getItem('sheet-open');\n";
        expect(run(code, '.ts')).toBe(code);
        expect(run("emit(node, 'db-toast')\n", '.ts')).toBe("emit(node, 'dg-toast')\n");
    });

    it('skips excluded paths and files marked glass-codemod-ignore', () => {
        const dir = mkdtempSync(path.join(tmpdir(), 'glass-codemod-'));
        const sandbox = path.join(dir, 'sandbox');
        mkdirSync(sandbox);
        const kept = path.join(sandbox, 'theme.ts');
        const marked = path.join(dir, 'marked.ts');
        const changed = path.join(dir, 'app.scss');
        const sandboxText = "export const color = 'var(--db-text)';\n";
        const markedText =
            "// glass-codemod-ignore: a backend contract\nconst c = 'var(--db-text)';\n";
        writeFileSync(kept, sandboxText);
        writeFileSync(marked, markedText);
        writeFileSync(changed, '.x { color: var(--db-text); }\n');
        const script = path.join(
            path.dirname(fileURLToPath(import.meta.url)),
            '../codemods/apply.mjs',
        );
        execFileSync(process.execPath, [script, `--exclude=${sandbox}`, dir], {encoding: 'utf8'});
        expect(readFileSync(kept, 'utf8')).toBe(sandboxText);
        expect(readFileSync(marked, 'utf8')).toBe(markedText);
        expect(readFileSync(changed, 'utf8')).not.toContain('--db-');
    });

    it('renames the --ui-* names the kit declares and keeps the ones an app declares', () => {
        expect(run('color: var(--ui-text);', '.scss')).toBe('color: var(--dg-ui-text);');
        expect(run('--ui-empty-copy: red;', '.scss')).toBe('--ui-empty-copy: red;');
    });

    it('sends each shared/lib/layout module to its own entry', () => {
        const source = [
            "import {useMobileHeaderAction} from '@/shared/lib/layout/mobileHeaderActionContext';",
            "import {MobileHeaderProviders} from '@/shared/lib/layout/mobileHeaderProviders';",
            "import {useAppLayoutMedia} from '@/shared/lib/layout/appLayoutMediaContext';",
            "import {ProjectHeaderActions} from '@/shared/lib/layout/projectHeaderActionsContext';",
            '',
        ].join('\n');
        expect(run(source, '.tsx')).toBe(
            [
                "import {useHeaderAction} from '@duckbugio/glass-ui/page';",
                "import {MobileHeaderProviders} from '@duckbugio/glass-ui/internal';",
                "import {useLayoutMedia} from '@duckbugio/glass-ui';",
                "import {ProjectHeaderActions} from '@/shared/lib/layout/projectHeaderActionsContext';",
                '',
            ].join('\n'),
        );
    });

    it('renames public names and module specifiers', () => {
        const source = [
            "import {WorkspacePage, type WorkspacePageProps} from '@/shared/ui/WorkspaceFrame';",
            "import {WorkspaceBackLink} from '@/shared/ui/WorkspacePageHeader/WorkspaceBackLink';",
            "import {Button} from './WorkspaceList';",
            'export const x = <WorkspacePage /> as WorkspacePageProps & WorkspacePageSchema;',
            '',
        ].join('\n');
        expect(run(source, '.tsx')).toBe(
            [
                "import {Page, type PageProps} from '@duckbugio/glass-ui/page';",
                "import {BackLink} from '@duckbugio/glass-ui/page';",
                "import {Button} from './WorkspaceList';",
                'export const x = <Page /> as PageProps & PageSchema;',
                '',
            ].join('\n'),
        );
    });

    it('reports merged names and rewrites files in place', () => {
        const dir = mkdtempSync(path.join(tmpdir(), 'glass-codemod-'));
        const file = path.join(dir, 'a.scss');
        writeFileSync(
            file,
            '.x { color: var(--db-canvas); background: var(--workspace-canvas); }\n',
        );
        const script = path.join(
            path.dirname(fileURLToPath(import.meta.url)),
            '../codemods/apply.mjs',
        );
        const out = execFileSync(process.execPath, [script, '--report', dir], {encoding: 'utf8'});
        expect(out).toContain('--db-canvas, --workspace-canvas\t-> --dg-canvas\t(merged)');
        expect(readFileSync(file, 'utf8')).toBe(
            '.x { color: var(--dg-canvas); background: var(--dg-canvas); }\n',
        );
    });
});
