/** Only the public AST fields used by this display transform. */
type MarkdownNode = {
    type: string;
    children?: MarkdownNode[];
    position?: {start: {offset?: number}; end: {offset?: number}};
};

const hasCellDivider = (source: string) => {
    for (let index = 0; index < source.length; index += 1) {
        if (source[index] === '\\') index += 1;
        else if (source[index] === '|') return true;
    }
    return false;
};

const isImplicitSingleCellRow = (row: MarkdownNode, source: string) => {
    const start = row.position?.start.offset;
    const end = row.position?.end.offset;
    return (
        row.children?.length === 1 &&
        start !== undefined &&
        end !== undefined &&
        !hasCellDivider(source.slice(start, end))
    );
};

/**
 * Deliberate display rule beyond GFM: trailing pipe-less single-cell rows of a
 * multi-column table are prose. Explicit ragged rows and one-column tables keep
 * GFM semantics. Work on the parsed tree so fences, escaped pipes and inline
 * formatting remain the library's responsibility; stored Markdown is untouched.
 */
const splitTableTail = (table: MarkdownNode, source: string): MarkdownNode[] => {
    const rows = table.children ?? [];
    if ((rows[0]?.children?.length ?? 0) < 2) return [table];
    let boundary = rows.length;
    while (boundary > 1 && isImplicitSingleCellRow(rows[boundary - 1], source)) {
        boundary -= 1;
    }
    if (boundary === rows.length) return [table];
    const paragraphs = rows.slice(boundary).map((row) => ({
        type: 'paragraph',
        children: row.children?.[0]?.children ?? [],
    }));
    return [{...table, children: rows.slice(0, boundary)}, ...paragraphs];
};

const rewriteTableTails = (children: MarkdownNode[], source: string) => {
    for (let index = 0; index < children.length; index += 1) {
        const child = children[index];
        if (child.type === 'table') {
            const replacement = splitTableTail(child, source);
            children.splice(index, 1, ...replacement);
            index += replacement.length - 1;
        } else if (child.children) {
            rewriteTableTails(child.children, source);
        }
    }
};

export const remarkTableProseBoundary =
    () => (tree: MarkdownNode, file: {toString: () => string}) => {
        if (tree.children) rewriteTableTails(tree.children, file.toString());
    };
