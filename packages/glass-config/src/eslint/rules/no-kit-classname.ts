import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './util.js';

const KIT = /^@duckbugio\/glass-/;

/**
 * No `className` or `style` on a component of the kit: a padding, margin or width put on a
 * `Card`, a `Flex` or a `RecordList` from outside fights the kit's own layout and breaks on the
 * next release. Spacing comes from the component's props (`padding`, `gap`) or from a wrapper of
 * the app's own.
 */
export const noKitClassname = createRule<[], 'prop'>({
    name: 'no-kit-classname',
    meta: {
        type: 'problem',
        docs: {description: 'Disallow className and style on components of the kit.'},
        schema: [],
        messages: {
            prop: "`{{prop}}` on the kit's `{{name}}`: use its props (padding, gap, tone…) or wrap it in an element of your own.",
        },
    },
    defaultOptions: [],
    create(context) {
        const kit = new Set<string>();
        const namespaces = new Set<string>();
        const kitName = (node: TSESTree.JSXOpeningElement['name']): string | undefined => {
            if (node.type === 'JSXIdentifier') return kit.has(node.name) ? node.name : undefined;
            if (node.type === 'JSXMemberExpression') {
                let root: TSESTree.JSXTagNameExpression = node;
                while (root.type === 'JSXMemberExpression') root = root.object;
                if (
                    root.type === 'JSXIdentifier' &&
                    (kit.has(root.name) || namespaces.has(root.name))
                )
                    return context.sourceCode.getText(node);
            }
            return undefined;
        };
        return {
            ImportDeclaration(node: TSESTree.ImportDeclaration) {
                if (!KIT.test(node.source.value) || node.importKind === 'type') return;
                for (const specifier of node.specifiers) {
                    if (specifier.type === 'ImportNamespaceSpecifier')
                        namespaces.add(specifier.local.name);
                    else if (/^[A-Z]/.test(specifier.local.name)) kit.add(specifier.local.name);
                }
            },
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type !== 'JSXIdentifier') return;
                const prop = node.name.name;
                if (prop !== 'className' && prop !== 'style') return;
                if (node.parent.type !== 'JSXOpeningElement') return;
                const name = kitName(node.parent.name);
                if (name) context.report({node, messageId: 'prop', data: {prop, name}});
            },
        };
    },
});
