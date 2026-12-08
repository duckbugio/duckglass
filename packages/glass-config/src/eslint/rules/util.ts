import {ESLintUtils, type TSESTree} from '@typescript-eslint/utils';

const ruleCreator = ESLintUtils.RuleCreator;

export const createRule = ruleCreator(
    (name) => `https://github.com/duckbugio/duckglass/tree/main/packages/glass-config#${name}`,
);

/** The static name of a member's property (`a.b`, `a['b']`), if it has one. */
export function propertyName(node: TSESTree.MemberExpression): string | undefined {
    if (!node.computed && node.property.type === 'Identifier') return node.property.name;
    if (node.property.type === 'Literal' && typeof node.property.value === 'string')
        return node.property.value;
    return undefined;
}

/** The text of a string literal or a template without expressions. */
export function staticString(node: TSESTree.Node | null | undefined): string | undefined {
    if (!node) return undefined;
    if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
    if (node.type === 'TemplateLiteral' && node.expressions.length === 0)
        return node.quasis[0]?.value.cooked ?? undefined;
    return undefined;
}

/** The name of a call's callee: `f()` → f, `a.b.f()` → f. */
export function calleeName(node: TSESTree.CallExpression): string | undefined {
    if (node.callee.type === 'Identifier') return node.callee.name;
    if (node.callee.type === 'MemberExpression') return propertyName(node.callee);
    return undefined;
}

/** Whether an identifier is read as a value or type, not declared as a property key. */
export function isReference(node: TSESTree.Identifier): boolean {
    const {parent} = node;
    if (parent.type === 'MemberExpression') return parent.object === node || parent.computed;
    if (
        parent.type === 'Property' ||
        parent.type === 'MethodDefinition' ||
        parent.type === 'PropertyDefinition'
    )
        return parent.value === node || (parent.computed && parent.key === node);
    if (parent.type === 'TSPropertySignature' || parent.type === 'TSMethodSignature')
        return parent.computed && parent.key === node;
    return true;
}

/** Whether a node is `name`, `window.name`, `globalThis.name` or `self.name`. */
export function isGlobal(node: TSESTree.Node, name: string): boolean {
    if (node.type === 'Identifier') return node.name === name;
    return (
        node.type === 'MemberExpression' &&
        propertyName(node) === name &&
        node.object.type === 'Identifier' &&
        ['window', 'globalThis', 'self'].includes(node.object.name)
    );
}

/** The name of the last segment of an expression: `a` → a, `a.b.c` → c. */
export function lastName(node: TSESTree.Node): string | undefined {
    if (node.type === 'Identifier') return node.name;
    if (node.type === 'MemberExpression') return propertyName(node);
    return undefined;
}

/** Whether `node` is a `.style` member (`el.style`, `ref.current.style`). */
export function isStyleObject(node: TSESTree.Node): boolean {
    return node.type === 'MemberExpression' && propertyName(node) === 'style';
}
