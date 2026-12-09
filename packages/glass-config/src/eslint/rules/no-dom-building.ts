import type {TSESTree} from '@typescript-eslint/utils';

import {calleeName, createRule, lastName, propertyName} from './util.js';

const HTML_PROPERTIES = new Set(['innerHTML', 'outerHTML']);
const DOCUMENT_WRITE = new Set(['write', 'writeln']);
const CREATE_METHODS = new Set(['createElement', 'createElementNS']);

/** `document`, `window.document`, `el.ownerDocument`, `frame.contentDocument`, `doc`. */
const isDocument = (node: TSESTree.Node): boolean => {
    const name = lastName(node);
    return name !== undefined && /^(document|ownerDocument|contentDocument|doc)$/.test(name);
};

export const noDomBuilding = createRule<[], 'html' | 'create' | 'dangerous'>({
    name: 'no-dom-building',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow building DOM by hand in app code: HTML strings and createElement bypass the kit components and their native presentation.',
        },
        schema: [],
        messages: {
            html: '`{{name}}` builds DOM from an HTML string: render kit components in React instead.',
            create: '`{{name}}` builds DOM by hand: render kit components in React instead.',
            dangerous:
                '`dangerouslySetInnerHTML` renders an HTML string: use kit components, or Markdown from @duckbugio/glass-ui/markdown.',
        },
    },
    defaultOptions: [],
    create(context) {
        return {
            AssignmentExpression(node: TSESTree.AssignmentExpression) {
                if (node.left.type !== 'MemberExpression') return;
                const name = propertyName(node.left);
                if (name && HTML_PROPERTIES.has(name))
                    context.report({node, messageId: 'html', data: {name}});
            },
            CallExpression(node: TSESTree.CallExpression) {
                const name = calleeName(node);
                if (!name || node.callee.type !== 'MemberExpression') return;
                const {object} = node.callee;
                if (name === 'insertAdjacentHTML' || name === 'createContextualFragment')
                    context.report({node, messageId: 'html', data: {name}});
                else if (DOCUMENT_WRITE.has(name) && isDocument(object))
                    context.report({node, messageId: 'html', data: {name: `document.${name}`}});
                else if (CREATE_METHODS.has(name) && isDocument(object))
                    context.report({node, messageId: 'create', data: {name: `document.${name}`}});
            },
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (
                    node.name.type === 'JSXIdentifier' &&
                    node.name.name === 'dangerouslySetInnerHTML'
                )
                    context.report({node, messageId: 'dangerous'});
            },
            Property(node: TSESTree.Property) {
                if (node.key.type === 'Identifier' && node.key.name === 'dangerouslySetInnerHTML')
                    context.report({node, messageId: 'dangerous'});
            },
        };
    },
});
