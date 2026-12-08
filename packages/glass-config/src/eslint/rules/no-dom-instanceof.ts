import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, propertyName} from './util.js';

const DOM_CLASS =
    /^(Node|Element|Text|Comment|Document|DocumentFragment|ShadowRoot|Window|EventTarget|CharacterData|HTML\w*Element|SVG\w*Element|MathMLElement)$/;

export const noDomInstanceof = createRule<[], 'instanceof'>({
    name: 'no-dom-instanceof',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow `instanceof` checks against DOM classes: they fail for nodes of another document, such as a native sheet.',
        },
        schema: [],
        messages: {
            instanceof:
                'Use isElement, isHTMLTag or isSvg from @duckbug/glass-ui instead of `instanceof {{name}}`: it fails for nodes of another document.',
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            BinaryExpression(node: TSESTree.BinaryExpression) {
                if (node.operator !== 'instanceof') return;
                const {right} = node;
                let name: string | undefined;
                if (right.type === 'Identifier') name = right.name;
                else if (right.type === 'MemberExpression') name = propertyName(right);
                if (name && DOM_CLASS.test(name))
                    context.report({node, messageId: 'instanceof', data: {name}});
            },
        };
    },
});
