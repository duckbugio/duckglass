import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, staticString} from './util.js';

/** Modules that drive the window, the webview or native chrome, with what an app uses instead. */
const CHROME_MODULES: Array<[RegExp, string]> = [
    [
        /^@duckbugio\/glass-native(\/|$)/,
        'kit components and the shell: they own every call to the native-glass plugin',
    ],
    [
        /^@tauri-apps\/api\/(window|webview|webviewWindow)$/,
        'the shell: it owns the window, its title bar and the webview',
    ],
    [
        /^@duckbugio\/glass-ui\/platform$/,
        'kit components and the shell: device facts are theirs, a page does not branch on them',
    ],
];

type Options = [{allow?: string[]}];

export const noChromeImports = createRule<Options, 'module'>({
    name: 'no-chrome-imports',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow imports of the native-glass SDK, the Tauri window and webview APIs and device facts in app code.',
        },
        schema: [
            {
                type: 'object',
                properties: {allow: {type: 'array', items: {type: 'string'}}},
                additionalProperties: false,
            },
        ],
        messages: {module: '{{source}} belongs to the kit and the shell: use {{instead}}.'},
    },
    defaultOptions: [{allow: []}],
    create(context, [{allow = []}]) {
        const check = (node: TSESTree.Node, source: string | undefined) => {
            if (source === undefined || allow.includes(source)) return;
            const match = CHROME_MODULES.find(([pattern]) => pattern.test(source));
            if (match)
                context.report({node, messageId: 'module', data: {source, instead: match[1]}});
        };
        return {
            ImportDeclaration: (node: TSESTree.ImportDeclaration) => check(node, node.source.value),
            ExportNamedDeclaration: (node: TSESTree.ExportNamedDeclaration) =>
                check(node, node.source?.value),
            ExportAllDeclaration: (node: TSESTree.ExportAllDeclaration) =>
                check(node, node.source.value),
            ImportExpression: (node: TSESTree.ImportExpression) =>
                check(node, staticString(node.source)),
        };
    },
});
