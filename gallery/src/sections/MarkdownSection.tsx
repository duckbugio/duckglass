import {CodeBlock, Markdown} from '@duckbugio/glass-ui/markdown';

import {Demo, Section} from '../Section';

const SAMPLE = `## Release notes

The kit renders **Markdown** with [links](#markdown), \`inline code\`, lists and tables.

- First point
- Second point with *emphasis*

| Platform | Material |
| --- | --- |
| macOS | Liquid Glass |
| iOS | Liquid Glass |

> A quoted line.

\`\`\`ts
export const greet = (name: string) => \`Hello, \${name}\`;
\`\`\`
`;

export function MarkdownSection() {
    return (
        <Section id="markdown" title="Markdown">
            <Demo name="Markdown" wide>
                <div className="gallery-fill">
                    <Markdown content={SAMPLE} />
                </div>
            </Demo>
            <Demo name="CodeBlock (a value as JSON)" wide>
                <div className="gallery-fill">
                    <CodeBlock language="json">
                        {{name: 'glass-ui', entries: ['.', '/page', '/filters'], private: false}}
                    </CodeBlock>
                </div>
            </Demo>
        </Section>
    );
}
