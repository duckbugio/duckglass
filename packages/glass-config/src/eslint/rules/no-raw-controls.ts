import type {TSESTree} from '@typescript-eslint/utils';

import {createRule, staticString} from './util.js';

/** Raw elements an app must not render, with the kit component that replaces each. */
const ELEMENTS: Record<string, string> = {
    button: 'Button, IconButton or Pressable',
    input: 'TextInput, Checkbox, Radio, Switch or Slider',
    textarea: 'TextArea',
    select: 'Select',
    dialog: 'Dialog, ConfirmDialog or a sheet from defineSheet',
    header: 'the shell header (useHeaderTitle, useHeaderAction)',
};

/** ARIA roles that turn a plain element into one of the controls above. */
const ROLES: Record<string, string> = {
    button: 'Button or Pressable',
    dialog: 'Dialog or a sheet from defineSheet',
    alertdialog: 'ConfirmDialog',
    tablist: 'TabList or the shell tab bar',
    tab: 'Tab',
    tabpanel: 'TabList',
    menu: 'DropdownMenu or ActionsMenu',
    menubar: 'DropdownMenu or ActionsMenu',
    menuitem: 'DropdownMenu items',
    banner: 'the shell header (useHeaderTitle, useHeaderAction)',
};

type Options = [{allow?: string[]}];

export const noRawControls = createRule<Options, 'element' | 'role'>({
    name: 'no-raw-controls',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow raw buttons, inputs, dialogs, headers and control roles in app code: the kit components own their native presentation.',
        },
        schema: [
            {
                type: 'object',
                properties: {allow: {type: 'array', items: {type: 'string'}}},
                additionalProperties: false,
            },
        ],
        messages: {
            element: 'Use {{replacement}} from @duckbug/glass-ui instead of a raw <{{name}}>.',
            role: 'Use {{replacement}} from @duckbug/glass-ui instead of role="{{name}}".',
        },
    },
    defaultOptions: [{allow: []}],
    create(context, [{allow = []}]) {
        const allowed = new Set(allow);
        return {
            JSXOpeningElement(node: TSESTree.JSXOpeningElement) {
                if (node.name.type !== 'JSXIdentifier') return;
                const {name} = node.name;
                const replacement = ELEMENTS[name];
                if (replacement && !allowed.has(name))
                    context.report({node, messageId: 'element', data: {name, replacement}});
            },
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'role') return;
                const value =
                    node.value?.type === 'JSXExpressionContainer'
                        ? staticString(
                              node.value.expression.type === 'JSXEmptyExpression'
                                  ? null
                                  : node.value.expression,
                          )
                        : staticString(node.value);
                for (const role of value?.split(/\s+/) ?? []) {
                    const replacement = ROLES[role];
                    if (replacement && !allowed.has(`role=${role}`))
                        context.report({node, messageId: 'role', data: {name: role, replacement}});
                }
            },
        };
    },
});
