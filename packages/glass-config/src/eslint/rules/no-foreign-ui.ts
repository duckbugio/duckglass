import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, staticString} from './util.js';

/** UI and icon kits an app or the kit must not import; glass-ui and glass-icons replace them. */
export const FOREIGN_UI = [
    /^@gravity-ui\//,
    /^lucide(-react|-static|-preact|-vue)?$/,
    /^lucide-react\//,
    /^react-icons(\/|$)/,
    /^@heroicons\//,
    /^@tabler\/icons/,
    /^@phosphor-icons\//,
    /^phosphor-react$/,
    /^react-feather$/,
    /^@fortawesome\//,
    /^@iconify\//,
    /^@radix-ui\//,
    /^@headlessui\//,
    /^@mui\//,
    /^@material-ui\//,
    /^@chakra-ui\//,
    /^@mantine\//,
    /^antd(\/|$)/,
    /^@ant-design\//,
    /^@blueprintjs\//,
    /^@fluentui\//,
    /^@primer\/react/,
    /^react-bootstrap(\/|$)/,
    /^bootstrap(\/|$)/,
    /^semantic-ui-react$/,
    /^@nextui-org\//,
    /^@heroui\//,
    /^@ark-ui\//,
    /^react-aria-components$/,
];

type Options = [{allow?: string[]}];

export const noForeignUi = createRule<Options, 'foreign'>({
    name: 'no-foreign-ui',
    meta: {
        type: 'problem',
        docs: {description: 'Disallow imports of other UI and icon kits.'},
        schema: [
            {
                type: 'object',
                properties: {allow: {type: 'array', items: {type: 'string'}}},
                additionalProperties: false,
            },
        ],
        messages: {
            foreign:
                '{{source}} is another UI or icon kit: use @duckbugio/glass-ui, and @duckbugio/glass-icons (defineIcon for an own drawing).',
        },
    },
    defaultOptions: [{allow: []}],
    create(context, [{allow = []}]) {
        const check = (node: TSESTree.Node, source: string | undefined) => {
            if (source === undefined || allow.includes(source)) return;
            if (FOREIGN_UI.some((pattern) => pattern.test(source)))
                context.report({node, messageId: 'foreign', data: {source}});
        };
        return {
            ImportDeclaration: (node: TSESTree.ImportDeclaration) => check(node, node.source.value),
            ExportNamedDeclaration: (node: TSESTree.ExportNamedDeclaration) =>
                check(node, node.source?.value),
            ExportAllDeclaration: (node: TSESTree.ExportAllDeclaration) =>
                check(node, node.source.value),
            ImportExpression: (node: TSESTree.ImportExpression) =>
                check(node, staticString(node.source)),
            CallExpression(node: TSESTree.CallExpression) {
                if (node.callee.type === 'Identifier' && node.callee.name === 'require')
                    check(node, staticString(node.arguments[0]));
            },
        };
    },
});
