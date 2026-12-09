import type {TSESTree} from '@typescript-eslint/utils';

import {calleeName, createRule, staticString} from './util.js';

/** Raw elements an app must not render, with the kit component that replaces each. */
const ELEMENTS: Record<string, string> = {
    button: 'Button, IconButton or Pressable',
    input: 'TextInput, Checkbox, Radio, Switch or Slider',
    textarea: 'TextArea',
    select: 'Select',
    dialog: 'Dialog, ConfirmDialog or a sheet from defineSheet',
    a: 'Link, Button href, useLinkProps or a sheet link',
    header: 'the shell header (useHeaderTitle, Toolbar, useSheetHeader)',
    nav: 'the manifest (the shell draws the sidebar, dock and tab bar)',
    footer: 'SheetFooter, Dialog.Footer or the manifest sidebarFooter',
    aside: 'the shell sidebar or a rail (SideIsland)',
    main: 'Page and PageContent (the shell draws the main region)',
    h1: 'Text variants, useHeaderTitle or SheetSection',
    h2: 'Text variants or SheetSection',
    h3: 'Text variants or SheetSection',
    h4: 'Text variants or SheetSection',
    h5: 'Text variants or SheetSection',
    h6: 'Text variants or SheetSection',
};

/** Handlers that make a plain element act as a control. */
const HANDLERS = new Set(['onClick', 'onKeyDown']);

/** Input types with no visible control of their own: a file picker's input, a hidden value. */
const PLAIN_INPUT_TYPES = new Set(['file', 'hidden']);

/** ARIA roles that turn a plain element into one of the controls above. */
const attributeValue = (attribute: TSESTree.JSXAttribute): string | undefined => {
    const {value} = attribute;
    if (value?.type !== 'JSXExpressionContainer') return staticString(value);
    return value.expression.type === 'JSXEmptyExpression'
        ? undefined
        : staticString(value.expression);
};

const inputType = (node: TSESTree.JSXOpeningElement): string | undefined => {
    for (const attribute of node.attributes)
        if (
            attribute.type === 'JSXAttribute' &&
            attribute.name.type === 'JSXIdentifier' &&
            attribute.name.name === 'type'
        )
            return attributeValue(attribute);
    return undefined;
};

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

export const noRawControls = createRule<Options, 'element' | 'role' | 'handler'>({
    name: 'no-raw-controls',
    meta: {
        type: 'problem',
        docs: {
            description:
                'Disallow raw buttons, inputs, dialogs and control roles in app code: the kit components own their native presentation.',
        },
        schema: [
            {
                type: 'object',
                properties: {allow: {type: 'array', items: {type: 'string'}}},
                additionalProperties: false,
            },
        ],
        messages: {
            element: 'Use {{replacement}} from @duckbugio/glass-ui instead of a raw <{{name}}>.',
            role: 'Use {{replacement}} from @duckbugio/glass-ui instead of role="{{name}}".',
            handler:
                '{{name}} on a <{{element}}> makes a control the kit does not know: use Button, IconButton or Pressable.',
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
                if (!replacement || allowed.has(name)) return;
                if (name === 'input' && PLAIN_INPUT_TYPES.has(inputType(node) ?? '')) return;
                context.report({node, messageId: 'element', data: {name, replacement}});
            },
            CallExpression(node: TSESTree.CallExpression) {
                // document.createElement('button'), React.createElement('input', …)
                const callee = calleeName(node);
                if (callee !== 'createElement' && callee !== 'createElementNS') return;
                const tag = staticString(node.arguments[callee === 'createElement' ? 0 : 1]);
                const replacement = tag ? ELEMENTS[tag.toLowerCase()] : undefined;
                if (tag && replacement && !allowed.has(tag.toLowerCase()))
                    context.report({node, messageId: 'element', data: {name: tag, replacement}});
            },
            JSXAttribute(node: TSESTree.JSXAttribute) {
                if (node.name.type !== 'JSXIdentifier') return;
                const owner = node.parent.type === 'JSXOpeningElement' ? node.parent.name : null;
                if (
                    HANDLERS.has(node.name.name) &&
                    owner?.type === 'JSXIdentifier' &&
                    /^[a-z]/.test(owner.name) &&
                    !ELEMENTS[owner.name] &&
                    !allowed.has(`${owner.name}[${node.name.name}]`)
                ) {
                    context.report({
                        node,
                        messageId: 'handler',
                        data: {name: node.name.name, element: owner.name},
                    });
                    return;
                }
                if (node.name.name !== 'role') return;
                const value = attributeValue(node);
                for (const role of value?.split(/\s+/) ?? []) {
                    const replacement = ROLES[role];
                    if (replacement && !allowed.has(`role=${role}`))
                        context.report({node, messageId: 'role', data: {name: role, replacement}});
                }
            },
        };
    },
});
