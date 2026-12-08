import type {TSESLint, TSESTree} from '@typescript-eslint/utils';

import {createRule, propertyName} from './util.js';

const DOM_CLASS =
    /^(Node|Element|Text|Comment|Document|DocumentFragment|ShadowRoot|Window|EventTarget|CharacterData|HTML\w*Element|SVG\w*Element|MathMLElement)$/;

/**
 * Whether `name` resolves to a class the file declares or imports itself. A local alias of a DOM
 * class (`const Element = window.Element`) is still the DOM's.
 */
const isOwnClass = (scope: TSESLint.Scope.Scope, name: string): boolean => {
    for (let current: TSESLint.Scope.Scope | null = scope; current; current = current.upper) {
        const variable = current.set.get(name);
        if (!variable) continue;
        return variable.defs.some((def) => {
            if (def.type !== 'Variable') return true;
            const init = def.node.init;
            const alias =
                init?.type === 'MemberExpression'
                    ? propertyName(init)
                    : init?.type === 'Identifier'
                      ? init.name
                      : undefined;
            return !(alias && DOM_CLASS.test(alias));
        });
    }
    return false;
};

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
                if (right.type === 'Identifier') {
                    // A class the code declares or imports itself (`class Comment`) is not the DOM's.
                    if (isOwnClass(context.sourceCode.getScope(node), right.name)) return;
                    name = right.name;
                } else if (right.type === 'MemberExpression') name = propertyName(right);
                if (name && DOM_CLASS.test(name))
                    context.report({node, messageId: 'instanceof', data: {name}});
            },
        };
    },
});
