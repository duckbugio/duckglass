import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './util.js';

/**
 * A class of the kit (`dg-*`), of Gravity UI (`g-*`) or of DuckBug's former kit (`db-*`) in a
 * class string or selector: `'g-root'`, `"btn dg-button"`, `'.dg-sheet > .g-text'`.
 */
const KIT_CLASS = /(?<![\w-])(?:g|dg|db)-[a-z][\w-]*/;

export const noKitClasses = createRule<[], 'class'>({
    name: 'no-kit-classes',
    meta: {
        type: 'problem',
        docs: {
            description:
                "Disallow the kit's and Gravity's class names in app code: an app styles its own classes and renders kit components.",
        },
        schema: [],
        messages: {
            class: '`{{name}}` is a class of the kit or of Gravity UI: render the kit component, and style your own classes.',
        },
    },
    defaultOptions: [],
    create(context) {
        const check = (node: TSESTree.Node, text: string | null | undefined) => {
            const match = text ? KIT_CLASS.exec(text) : null;
            if (match) context.report({node, messageId: 'class', data: {name: match[0]}});
        };
        return {
            Literal(node: TSESTree.Literal) {
                if (typeof node.value !== 'string') return;
                // Module specifiers name packages, not classes.
                const {parent} = node;
                if (
                    parent.type === 'ImportDeclaration' ||
                    parent.type === 'ExportNamedDeclaration' ||
                    parent.type === 'ExportAllDeclaration' ||
                    parent.type === 'ImportExpression'
                )
                    return;
                check(node, node.value);
            },
            TemplateElement: (node: TSESTree.TemplateElement) => check(node, node.value.cooked),
        };
    },
});
