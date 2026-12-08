type MarkdownNode = {
    type: string;
    children?: MarkdownNode[];
    position?: {start: {offset?: number}; end: {offset?: number}};
};

/** Display standalone bold section labels as headings, including lazy list continuations. */
export function remarkStandaloneStrongHeadings(this: {parse: (source: string) => MarkdownNode}) {
    const parse = this.parse.bind(this);
    return (tree: MarkdownNode, file: {toString: () => string}) => {
        const source = file.toString();
        const edits: {start: number; end: number; value: string}[] = [];
        const visit = (node: MarkdownNode) => {
            const start = node.position?.start.offset;
            const end = node.position?.end.offset;
            if (node.type === 'strong' && start !== undefined && end !== undefined) {
                const lineStart = source.lastIndexOf('\n', start - 1) + 1;
                const nextLine = source.indexOf('\n', end);
                const lineEnd = nextLine < 0 ? source.length : nextLine;
                const prefix = source.slice(lineStart, start);
                const suffix = source.slice(end, lineEnd);
                const label = source.slice(start + 2, end - 2);
                if (
                    /^ {0,3}$/.test(prefix) &&
                    /^\s*$/.test(suffix) &&
                    !label.includes('\n') &&
                    source.slice(lineEnd).trim().length > 0
                ) {
                    edits.push({
                        start: lineStart,
                        end: lineEnd,
                        value: `\n${prefix}### ${label.replace(/(^|\s)(#+)(\s*)$/, '$1\\$2$3')}\n`,
                    });
                }
            }
            node.children?.forEach(visit);
        };
        visit(tree);
        if (!edits.length) return undefined;
        // The parsed tree excludes code, escaped markup and literal inline spans.
        let normalized = source;
        for (const edit of [...edits].reverse()) {
            normalized = normalized.slice(0, edit.start) + edit.value + normalized.slice(edit.end);
        }
        Object.assign(file, {value: normalized});
        return parse(normalized);
    };
}
