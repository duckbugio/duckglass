import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './util.js';

/** What a page's `Toolbar` holds: each draws its native control on iPhone and iPad. */
const ALLOWED = new Set([
    'PageTabs',
    'Filters',
    'SearchField',
    'ActionsMenu',
    'SettingsButton',
    'HelpButton',
    'CreateButton',
]);
/** Wrappers whose children count as the toolbar's own. */
const TRANSPARENT = new Set(['HeaderActionGroup']);

const KIT = /^@duckbugio\/glass-/;

const nameOf = (node: TSESTree.JSXOpeningElement) =>
    node.name.type === 'JSXIdentifier' ? node.name.name : undefined;

/**
 * A `Toolbar` of the kit holds only page views, filters, search and the page's buttons: a
 * `Button`, a `Text`, a local tab strip or a `div` in it is drawn on the web and lost (or
 * covered) on a device, where the toolbar is native.
 */
export const toolbarChildren = createRule<[], 'child'>({
    name: 'toolbar-children',
    meta: {
        type: 'problem',
        docs: {description: "Allow only the kit's toolbar controls inside a Toolbar."},
        schema: [],
        messages: {
            child: '`{{name}}` in a Toolbar: it holds only PageTabs, Filters, SearchField, ActionsMenu, SettingsButton, HelpButton and CreateButton (each has a native form on a device).',
        },
    },
    defaultOptions: [],
    create(context) {
        const toolbars = new Set<string>();
        const report = (node: TSESTree.Node, name: string) =>
            context.report({node, messageId: 'child', data: {name}});
        const visit = (node: TSESTree.Node): void => {
            switch (node.type) {
                case 'JSXText':
                    if (node.value.trim()) report(node, 'text');
                    return;
                case 'JSXExpressionContainer':
                    if (node.expression.type !== 'JSXEmptyExpression') visit(node.expression);
                    return;
                case 'ConditionalExpression':
                    visit(node.consequent);
                    visit(node.alternate);
                    return;
                case 'LogicalExpression':
                    visit(node.right);
                    return;
                case 'JSXFragment':
                    node.children.forEach(visit);
                    return;
                case 'JSXElement': {
                    const name = nameOf(node.openingElement);
                    if (name && TRANSPARENT.has(name)) node.children.forEach(visit);
                    else if (!name || !ALLOWED.has(name))
                        report(node, name ?? context.sourceCode.getText(node.openingElement.name));
                    return;
                }
                default:
                    // null, a variable or a call: not checkable here.
                    return;
            }
        };
        return {
            ImportDeclaration(node: TSESTree.ImportDeclaration) {
                if (!KIT.test(node.source.value)) return;
                for (const specifier of node.specifiers)
                    if (
                        specifier.type === 'ImportSpecifier' &&
                        specifier.imported.type === 'Identifier' &&
                        specifier.imported.name === 'Toolbar'
                    )
                        toolbars.add(specifier.local.name);
            },
            JSXElement(node: TSESTree.JSXElement) {
                const name = nameOf(node.openingElement);
                if (name && toolbars.has(name)) node.children.forEach(visit);
            },
        };
    },
});
