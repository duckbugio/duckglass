import type {TSESTree} from '@typescript-eslint/utils';

import {createRule} from './util.js';

const MENUS = new Set(['ActionsMenu', 'RowActionsMenu', 'DropdownMenu']);
/** Files of an entity's row or sheet, where a menu is the entity's own. */
const ENTITY_FILE = /(?:Row|Sheet|Item)\.tsx$|\/(?:sheets|rows)\//;

/**
 * An entity's menu is built by its one items builder (`invoiceItems`, `useInvoiceActions`):
 * an `items={[{…}]}` written at a row or in a sheet drifts from the other menus of the same
 * entity. A row's `RowActionsMenu` is checked everywhere; other menus in row and sheet files.
 */
export const menuItemsBuilder = createRule<[], 'inline'>({
    name: 'menu-items-builder',
    meta: {
        type: 'problem',
        docs: {description: "Require an entity's menu items to come from its items builder."},
        schema: [],
        messages: {
            inline: "Menu items written in place: build them with the entity's items builder (one per entity, used by the row, the sheet and every other menu).",
        },
    },
    defaultOptions: [],
    create(context) {
        const entityFile = ENTITY_FILE.test(context.filename.replaceAll('\\', '/'));
        return {
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'items') return;
                const opening = node.parent;
                if (opening.type !== 'JSXOpeningElement' || opening.name.type !== 'JSXIdentifier')
                    return;
                const menu = opening.name.name;
                if (!MENUS.has(menu) || (menu !== 'RowActionsMenu' && !entityFile)) return;
                const value = node.value;
                if (
                    value?.type === 'JSXExpressionContainer' &&
                    value.expression.type === 'ArrayExpression' &&
                    value.expression.elements.some(
                        (element) => element?.type === 'ObjectExpression',
                    )
                )
                    context.report({node, messageId: 'inline'});
            },
        };
    },
});
