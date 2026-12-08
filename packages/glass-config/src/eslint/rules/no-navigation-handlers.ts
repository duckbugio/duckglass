import type {TSESTree} from '@typescript-eslint/utils';

import {calleeName, createRule, propertyName, staticString} from './util.js';

const EVENTS = new Set([
    'popstate',
    'hashchange',
    'touchstart',
    'touchmove',
    'touchend',
    'touchcancel',
]);
const PROPERTIES = new Set([
    'onpopstate',
    'onhashchange',
    'ontouchstart',
    'ontouchmove',
    'ontouchend',
]);
const JSX_PROPS = new Set(['onTouchStart', 'onTouchMove', 'onTouchEnd', 'onTouchCancel']);

export const noNavigationHandlers = createRule<[], 'handler'>({
    name: 'no-navigation-handlers',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow history and touch handlers in app code: the shell owns Back, edge swipes, drawers and history.',
        },
        schema: [],
        messages: {
            handler:
                '{{name}} handlers belong to the shell, which owns Back, edge swipes and history. Use routes, glassRoute({parent}) and kit components.',
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            CallExpression(node: TSESTree.CallExpression) {
                if (calleeName(node) !== 'addEventListener') return;
                const event = staticString(node.arguments[0]);
                if (event && EVENTS.has(event))
                    context.report({node, messageId: 'handler', data: {name: event}});
            },
            AssignmentExpression(node: TSESTree.AssignmentExpression) {
                const {left} = node;
                let name: string | undefined;
                if (left.type === 'MemberExpression') name = propertyName(left);
                else if (left.type === 'Identifier') name = left.name;
                if (name && PROPERTIES.has(name))
                    context.report({node, messageId: 'handler', data: {name}});
            },
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type === 'JSXIdentifier' && JSX_PROPS.has(node.name.name))
                    context.report({node, messageId: 'handler', data: {name: node.name.name}});
            },
        };
    },
});
