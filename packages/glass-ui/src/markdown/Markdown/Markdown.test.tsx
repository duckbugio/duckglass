import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {TestRouter, useTestLocation} from '../../../test/navigation';
import {Markdown} from './Markdown';
import {MarkdownLinkResolverContext} from './MarkdownLink';
import {tableProseRegression} from './Markdown.fixtures';
import {t} from '../../intl';

const Location = () => <output>{useTestLocation().pathname}</output>;

it('opens the links the app resolves in place and keeps the others external', async () => {
    const resolve = (href?: string) =>
        href?.startsWith('https://app.example/docs?')
            ? href.slice('https://app.example'.length)
            : null;
    render(
        <TestRouter>
            <MarkdownLinkResolverContext value={resolve}>
                <Markdown
                    content={
                        '[source](https://app.example/docs?document=article) [other](https://example.test/docs?document=article)'
                    }
                />
            </MarkdownLinkResolverContext>
            <Location />
        </TestRouter>,
    );
    expect(screen.getByRole('link', {name: 'other'})).toHaveAttribute('target', '_blank');
    const source = screen.getByRole('link', {name: 'source'});
    expect(source).toHaveAttribute('href', '/docs?document=article');
    expect(source).not.toHaveAttribute('target');
    fireEvent.click(source);
    await waitFor(() =>
        expect(screen.getByRole('status')).toHaveTextContent('/docs?document=article'),
    );
});

it('highlights TypeScript on a cold Markdown renderer without application startup', async () => {
    const {container} = render(
        <Markdown content={'```typescript\nconst value: string = "ready";\n```'} />,
    );
    await waitFor(() =>
        expect(container.querySelector('.token.keyword')).toHaveTextContent('const'),
    );
});

it('retains registered PHP grammar in a Markdown-only entry', async () => {
    const {container} = render(<Markdown content={'```php\n<?php $value = 42;\n```'} />);
    await waitFor(() =>
        expect(container.querySelector('.token.variable')).toHaveTextContent('$value'),
    );
});

it('copies the original code text without putting the parser node on the DOM', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const previous = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}});
    try {
        const {container} = render(<Markdown content={'```text\none | two\n```'} />);
        expect(container.querySelector('pre')).not.toHaveAttribute('node');
        fireEvent.click(screen.getByRole('button', {name: t('common.copyCode')}));
        expect(writeText).toHaveBeenCalledWith('one | two\n');
    } finally {
        if (previous) Object.defineProperty(navigator, 'clipboard', previous);
        else Reflect.deleteProperty(navigator, 'clipboard');
    }
});

it('keeps GFM table alignment, escaped pipes and explicitly ragged rows', () => {
    render(
        <Markdown
            content={[
                '| Server | Host | Result |',
                '| :--- | :---: | ---: |',
                '| API | example.test | `a\\|b` |',
                '| DB | escaped \\| text |',
                '| One cell |',
                '| A | B | C | ignored extra cell |',
            ].join('\n')}
        />,
    );
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(5);
    expect(within(rows[1]).getAllByRole('cell')).toHaveLength(3);
    expect(within(rows[2]).getAllByRole('cell')[2]).toBeEmptyDOMElement();
    expect(within(rows[3]).getAllByRole('cell')[0]).toHaveTextContent('One cell');
    expect(within(table).getByText('a|b').tagName).toBe('CODE');
    expect(within(table).getByText('escaped | text')).toBeVisible();
    expect(within(table).queryByText('ignored extra cell')).toBeNull();
    expect(within(table).getByRole('columnheader', {name: 'Host'})).toHaveStyle({
        textAlign: 'center',
    });
});

it('keeps a paragraph after a blank line outside the table', () => {
    render(<Markdown content={'A | B\n--- | ---\none | two\n\nAfter the table.'} />);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('After the table.').tagName).toBe('P');
});

it('moves only the terminal pipe-less suffix out of a multi-column table', () => {
    render(
        <Markdown
            content={[
                '| Server | Host | Result |',
                '| --- | --- | --- |',
                '| API | example.test | Ready |',
                '| DB | database.test | Ready |',
                'Commands were read-only: `whoami`, **uptime** and [health](https://example.test).',
                'Credentials were not requested.',
                '',
                '## Next steps',
            ].join('\n')}
        />,
    );
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3);
    const paragraph = screen.getByText('Commands were read-only:', {exact: false});
    expect(paragraph.tagName).toBe('P');
    expect(paragraph.closest('table')).toBeNull();
    expect(within(paragraph).getByText('whoami').tagName).toBe('CODE');
    expect(within(paragraph).getByText('uptime').tagName).toBe('STRONG');
    expect(within(paragraph).getByRole('link', {name: 'health'})).toHaveAttribute(
        'href',
        'https://example.test',
    );
    expect(screen.getByRole('heading', {name: 'Next steps'})).toBeVisible();
});

it('renders the reported two prose lines as separate paragraphs before the heading and list', () => {
    render(<Markdown content={tableProseRegression} />);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    const commands = screen.getByText('Команды — только чтение:', {exact: false});
    const observation = screen.getByText('Одно наблюдение не по запросу, но важное:', {
        exact: false,
    });
    expect(commands.tagName).toBe('P');
    expect(observation.tagName).toBe('P');
    expect(table.parentElement?.nextElementSibling).toBe(commands);
    expect(commands.nextElementSibling).toBe(observation);
    expect(observation.nextElementSibling).toBe(
        screen.getByRole('heading', {name: 'Что изменено в автоматизации'}),
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
});

it('re-evaluates incomplete table rows as streaming content gains a divider', () => {
    const {rerender} = render(<Markdown content={'A | B\n--- | ---\none | two\nPartial'} />);
    expect(screen.getByText('Partial').tagName).toBe('P');
    rerender(<Markdown content={'A | B\n--- | ---\none | two\nPartial | Complete'} />);
    expect(screen.getByText('Partial').tagName).toBe('TD');
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3);
});

it('keeps implicit interior rows and explicitly marked final single-cell rows', () => {
    render(<Markdown content={'A | B\n--- | ---\ninterior\none | two\n| final |'} />);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
    expect(screen.getByText('interior').tagName).toBe('TD');
    expect(screen.getByText('final').tagName).toBe('TD');
});

it('keeps pipe-less rows in a one-column table', () => {
    render(<Markdown content={'| Result |\n| --- |\nReady\nComplete'} />);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText('Complete').tagName).toBe('TD');
});

it.each(['> ', '  '])('repairs a table suffix inside its %j container', (prefix) => {
    const table = ['A | B', '--- | ---', 'one | two', 'After the table.'];
    const source = prefix === '  ' ? '- Item\n\n' : '';
    const {container} = render(
        <Markdown content={source + table.map((line) => prefix + line).join('\n')} />,
    );
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    const paragraph = screen.getByText('After the table.');
    expect(paragraph.tagName).toBe('P');
    expect(paragraph.closest(prefix === '> ' ? 'blockquote' : 'li')).not.toBeNull();
    expect(container.querySelectorAll('table')).toHaveLength(1);
});

it('preserves escaped prose pipes and keeps fences, lists and links after a table', () => {
    render(
        <Markdown
            content={[
                'A | B',
                '--- | ---',
                'one | two',
                'Use `a\\|b` after the table.',
                '',
                '- [Link](https://example.test)',
                '',
                '~~~text',
                'code | stays code',
                '~~~',
            ].join('\n')}
        />,
    );
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('a|b').closest('p')).not.toBeNull();
    expect(screen.getByRole('link', {name: 'Link'}).closest('li')).not.toBeNull();
    expect(screen.getByText('code | stays code').closest('pre')).not.toBeNull();
});

it('preserves CommonMark setext headings and explicit thematic breaks', () => {
    render(<Markdown content={'Title\n=====\n\nSubtitle\n-----\n\nParagraph\n\n---\n\nNext'} />);
    expect(screen.getByRole('heading', {level: 1, name: 'Title'})).toBeVisible();
    expect(screen.getByRole('heading', {level: 2, name: 'Subtitle'})).toBeVisible();
    expect(screen.getAllByRole('separator')).toHaveLength(1);
    expect(screen.getByText('Paragraph').tagName).toBe('P');
});

it.each(['~~~', '````', '```'])(
    'does not rewrite Markdown-like text inside a %s fence',
    (fence) => {
        const source = 'Heading\n---\nA | B\n--- | ---\none | two\n\nParagraph';
        const {container} = render(<Markdown content={`${fence}\n${source}\n${fence}`} />);
        expect(container.querySelector('pre code')?.textContent).toBe(source);
        expect(screen.queryByRole('table')).toBeNull();
        expect(screen.queryByRole('heading')).toBeNull();
    },
);

it('preserves an unfinished code fence while streaming', () => {
    const source = 'Heading\n---\n```\nStill code';
    const {container} = render(<Markdown content={['````', source].join('\n')} />);
    expect(container.querySelector('pre code')?.textContent).toBe(source);
    expect(screen.queryByRole('heading')).toBeNull();
});

it('preserves list numbering and GFM task-list semantics', () => {
    const {container} = render(
        <Markdown content={'3. Third\n4. Fourth\n\n- [x] Done\n- [ ] Pending'} />,
    );
    expect(container.querySelector('ol')).toHaveAttribute('start', '3');
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes[0]).toBeChecked();
    expect(boxes[1]).not.toBeChecked();
    expect(boxes.every((box) => box.hasAttribute('disabled'))).toBe(true);
    expect(container.querySelector('.contains-task-list .task-list-item')).not.toBeNull();
});

it('keeps raw HTML inert and blocks unsafe link protocols', () => {
    const {container} = render(
        <Markdown
            content={[
                '[safe](https://example.test) [unsafe](javascript:alert%281%29)',
                '',
                '<img src=x onerror="alert(1)"><script>alert(2)</script>',
            ].join('\n')}
        />,
    );
    const safe = screen.getByRole('link', {name: 'safe'});
    expect(safe).toHaveAttribute('rel', 'noopener noreferrer');
    expect(safe).toHaveAttribute('href', 'https://example.test');
    expect(screen.getByText('unsafe').getAttribute('href') ?? '').not.toMatch(/^javascript:/i);
    expect(container.querySelector('script, img, [onerror]')).toBeNull();
});

it('preserves footnote targets, accessible labels and same-page return links', () => {
    const {container} = render(
        <Markdown content={'Finding[^source].\n\n[^source]: Source details.'} />,
    );
    const reference = container.querySelector('a[data-footnote-ref]');
    const label = container.querySelector('#footnote-label');
    const note = container.querySelector('li#user-content-fn-source');
    const backReference = container.querySelector('a[data-footnote-backref]');
    expect(reference).toHaveAttribute('id', 'user-content-fnref-source');
    expect(reference).toHaveAttribute('href', '#user-content-fn-source');
    expect(reference).toHaveAttribute('aria-describedby', 'footnote-label');
    expect(reference).not.toHaveAttribute('target');
    expect(label?.tagName).toBe('H2');
    expect(label).toHaveClass('sr-only');
    expect(note).toHaveTextContent('Source details.');
    expect(backReference).toHaveAttribute('href', '#user-content-fnref-source');
    expect(backReference).toHaveAttribute('aria-label', 'Back to reference 1');
    expect(backReference).not.toHaveAttribute('target');
    expect(container.querySelector('[node]')).toBeNull();
});

it('preserves link titles while keeping fragments local and external links isolated', () => {
    render(
        <Markdown
            content={
                '[local](#details "Jump to details") [external](https://example.test "Source")'
            }
        />,
    );
    const local = screen.getByRole('link', {name: 'local'});
    const external = screen.getByRole('link', {name: 'external'});
    expect(local).toHaveAttribute('href', '#details');
    expect(local).toHaveAttribute('title', 'Jump to details');
    expect(local).not.toHaveAttribute('target');
    expect(external).toHaveAttribute('title', 'Source');
    expect(external).toHaveAttribute('target', '_blank');
    expect(external).toHaveAttribute('rel', 'noopener noreferrer');
});

it('does not load mutable external media in reviewed public text', () => {
    const {container} = render(
        <Markdown
            allowImages={false}
            content={'![Image description](https://example.test/changing.png)\n\n**Reviewed text**'}
        />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('Image description')).toBeInTheDocument();
    expect(container.querySelector('strong')).toHaveTextContent('Reviewed text');
});

it('separates standalone bold section labels from prose and lazy list continuations', () => {
    render(
        <Markdown
            content={
                'Introduction.\n**Errors and logs**\n- Inspect failures.\n- Resolve errors.\n**Task boards**\n- Create a card.'
            }
        />,
    );
    expect(screen.getByRole('heading', {name: 'Errors and logs'})).toBeVisible();
    const heading = screen.getByRole('heading', {name: 'Task boards'});
    expect(heading.closest('li')).toBeNull();
    expect(screen.getAllByRole('list')).toHaveLength(2);
});

it('preserves inline emphasis and literal standalone bold syntax in code', () => {
    const {container} = render(
        <Markdown
            content={
                'Keep **important** text.\n\n```text\n**Not a heading**\n```\n\n`**Literal**`\n\n\\**Escaped**'
            }
        />,
    );
    expect(screen.queryByRole('heading')).toBeNull();
    expect(container.querySelector('strong')).toHaveTextContent('important');
    expect(container.querySelector('pre')).toHaveTextContent('**Not a heading**');
});

it.each(['Use #', 'Flags ##', '#'])(
    'preserves literal closing hashes in bold section %s',
    (label) => {
        render(<Markdown content={`**${label}**\nDetails`} />);
        expect(screen.getByRole('heading', {level: 3, name: label})).toBeVisible();
    },
);
