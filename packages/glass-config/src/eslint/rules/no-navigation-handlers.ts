import type {TSESTree} from '@typescript-eslint/utils';

import {calleeName, createRule, isGlobal, propertyName, staticString} from './util.js';

const EVENTS = new Set([
    'popstate',
    'navigate',
    'hashchange',
    'touchstart',
    'touchmove',
    'touchend',
    'touchcancel',
]);
const PROPERTIES = new Set([
    'onpopstate',
    'onhashchange',
    'onnavigate',
    'ontouchstart',
    'ontouchmove',
    'ontouchend',
]);
/** History and Navigation API calls that move between entries. */
const HISTORY_METHODS = new Set(['back', 'forward', 'go', 'pushState', 'replaceState']);
const NAVIGATION_METHODS = new Set(['back', 'forward', 'navigate', 'traverseTo', 'reload']);

const JSX_PROPS = new Set(['onTouchStart', 'onTouchMove', 'onTouchEnd', 'onTouchCancel']);

/** `location`, `window.location`, `document.location`. */
const isLocation = (node: TSESTree.Node) =>
    isGlobal(node, 'location') ||
    (node.type === 'MemberExpression' &&
        propertyName(node) === 'location' &&
        isGlobal(node.object, 'document'));

export const noNavigationHandlers = createRule<[], 'handler' | 'history' | 'location'>({
    name: 'no-navigation-handlers',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow history and touch handlers and direct history calls in app code: the shell owns Back, edge swipes, drawers and history.',
        },
        schema: [],
        messages: {
            handler:
                '{{name}} handlers belong to the shell, which owns Back, edge swipes and history. Use routes, glassRoute({parent}) and kit components.',
            history:
                '`{{name}}` moves through history behind the router: navigate with the router, and leave Back to the shell.',
            location:
                '`{{name}}` reloads the app behind the router: use useNavigation().navigate (or Button href) from @duckbugio/glass-ui.',
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            CallExpression(node: TSESTree.CallExpression) {
                const method = calleeName(node);
                if (node.callee.type === 'MemberExpression' && method) {
                    const {object} = node.callee;
                    if (
                        (HISTORY_METHODS.has(method) && isGlobal(object, 'history')) ||
                        (NAVIGATION_METHODS.has(method) && isGlobal(object, 'navigation'))
                    ) {
                        const owner = isGlobal(object, 'history') ? 'history' : 'navigation';
                        context.report({
                            node,
                            messageId: 'history',
                            data: {name: `${owner}.${method}()`},
                        });
                        return;
                    }
                }
                if (
                    node.callee.type === 'MemberExpression' &&
                    (method === 'assign' || method === 'replace') &&
                    isLocation(node.callee.object)
                ) {
                    context.report({
                        node,
                        messageId: 'location',
                        data: {name: `location.${method}()`},
                    });
                    return;
                }
                if (method !== 'addEventListener') return;
                const event = staticString(node.arguments[0]);
                if (event && EVENTS.has(event))
                    context.report({node, messageId: 'handler', data: {name: event}});
            },
            AssignmentExpression(node: TSESTree.AssignmentExpression) {
                const {left} = node;
                if (
                    isLocation(left) ||
                    (left.type === 'MemberExpression' &&
                        propertyName(left) === 'href' &&
                        isLocation(left.object))
                ) {
                    context.report({node, messageId: 'location', data: {name: 'location.href ='}});
                    return;
                }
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
