import type React from 'react';
import {useEffect, useMemo, useRef} from 'react';
import {CopyTextButton} from '../../components/CopyTextButton/CopyTextButton';
import renderMarkdownTree from 'react-markdown';
import type {Components, ExtraProps} from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {remarkStandaloneStrongHeadings} from './remarkStandaloneStrongHeadings';
import {remarkTableProseBoundary} from './remarkTableProseBoundary';
import {MarkdownLink} from './MarkdownLink';
import {Prism} from '../../lib/prism';
import {t} from '../../intl';
import './Markdown.scss';

export type MarkdownProps = {
    content: string;
    allowImages?: boolean;
    className?: string;
    /**
     * Quick Start: Secondary paragraphs, denser margins.
     * The sizes of headings / paragraphs are uniform for all modes and are set in
     * `Markdown.scss` (h1=22, h2=18, h3=16, h4-h6=14, p=14).
     * Gravity `<Text variant="header-2">` wrapper, but its inline classes (via
     * `g-text_variant_*`) interrupted our SCSS and gave h3 ≈ 20-24px - in chat-room.
     * Bubble, it looked like an overblown h1. Now rendering native HTML.
     * SCSS remains the only source of size.
     */
    compactTypography?: boolean;
};

const CodeBlock: React.FC<{children: React.ReactNode; className?: string}> = ({
    children,
    className,
}) => {
    const codeRef = useRef<HTMLElement>(null);
    const language = className?.replace('language-', '');

    useEffect(() => {
        if (codeRef.current && language) {
            Prism.highlightElement(codeRef.current);
        }
    }, [children, language]);

    return (
        <code ref={codeRef} className={className}>
            {String(children).replace(/\n$/, '')}
        </code>
    );
};

const getCodeText = (node: ExtraProps['node']) => {
    const code = node?.children[0];
    if (code?.type !== 'element' || code.tagName !== 'code') return '';
    return code.children.map((part) => (part.type === 'text' ? part.value : '')).join('');
};

const PreWithCopy = ({node, ...props}: React.ComponentPropsWithoutRef<'pre'> & ExtraProps) => (
    <div className="dg-markdown-pre-container">
        <div className="dg-markdown-copy-button-container">
            <CopyTextButton
                className="dg-markdown-copy-button"
                getText={() => getCodeText(node)}
                label={t('common.copyCode')}
            />
        </div>
        <pre {...props} />
    </div>
);

const markdownComponents: Components = {
    pre: PreWithCopy,
    code: ({className, children}) => <CodeBlock className={className}>{children}</CodeBlock>,
    a: ({node: _node, ...props}) => <MarkdownLink {...props} />,
    /* <table> with long cells pushes the parent – bubble bursts
     * And then you have a horizontal scroll at the level of the whole chat.
     * in <div> with overflow-x:auto, so that the table itself is scrolled and the bubble
     * The max-width margin is shifted to the wrapper, or double gap. */
    table: ({children}) => (
        <div className="dg-markdown-table-scroll">
            <table>{children}</table>
        </div>
    ),
};

// Public review covers stored text, not mutable media served by third parties.
const textOnlyMarkdownComponents: Components = {
    ...markdownComponents,
    img: ({alt}) => <span>{alt}</span>,
};

const remarkPlugins = [remarkGfm, remarkStandaloneStrongHeadings, remarkTableProseBoundary];
/** Sources whose rendered trees are kept, least recently used first. */
const RENDERED_LIMIT = 200;
const rendered = new Map<string, React.ReactElement>();
/**
 * Parsing dominates rendering a long message, and a message mounts many times: a virtualized
 * chat row mounts whenever it scrolls into view and again in every reopened thread. The rendered
 * tree depends on the source and the component set only, so a source mounted again reuses it.
 * react-markdown's default export (v10) is a synchronous function without hooks, so calling it
 * here is safe.
 */
const renderMarkdown = (content: string, allowImages: boolean) => {
    const key = `${allowImages ? 'media' : 'text'}\u0000${content}`;
    const cached = rendered.get(key);
    if (cached) {
        rendered.delete(key);
        rendered.set(key, cached);
        return cached;
    }
    const tree = renderMarkdownTree({
        children: content,
        remarkPlugins,
        components: allowImages ? markdownComponents : textOnlyMarkdownComponents,
    });
    rendered.set(key, tree);
    if (rendered.size > RENDERED_LIMIT) rendered.delete(rendered.keys().next().value ?? key);
    return tree;
};

export const Markdown: React.FC<MarkdownProps> = ({
    content,
    className,
    compactTypography = false,
    allowImages = true,
}) => {
    const rootClass = useMemo(
        () =>
            [
                'dg-markdown',
                compactTypography ? 'dg-markdown--compact-typography' : '',
                className ?? '',
            ]
                .filter(Boolean)
                .join(' '),
        [compactTypography, className],
    );
    const tree = useMemo(() => renderMarkdown(content, allowImages), [content, allowImages]);

    return (
        <div className={rootClass} data-native-selectable="true">
            {tree}
        </div>
    );
};
