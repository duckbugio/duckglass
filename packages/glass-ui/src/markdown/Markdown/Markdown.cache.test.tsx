import {render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {Markdown} from './Markdown';
import type * as Headings from './remarkStandaloneStrongHeadings';

// Each parse builds a processor, which attaches every remark plugin once.
const parses = vi.hoisted(() => ({count: 0}));
vi.mock('./remarkStandaloneStrongHeadings', async (importOriginal) => {
    const original = await importOriginal<typeof Headings>();
    const plugin = original.remarkStandaloneStrongHeadings;
    return {
        remarkStandaloneStrongHeadings(this: ThisParameterType<typeof plugin>) {
            parses.count += 1;
            return plugin.call(this);
        },
    };
});

it('parses a source once however many times it mounts', () => {
    const content = 'A **cached** answer about `useChatScroll`.';
    const first = render(<Markdown content={content} />);
    expect(screen.getByText('cached')).toBeTruthy();
    first.unmount();
    // A virtualized row scrolled back into view, or the thread opened again.
    const again = render(<Markdown content={content} />);
    expect(screen.getByText('cached').tagName).toBe('STRONG');
    again.unmount();
    expect(parses.count).toBe(1);
    // A text-only rendering of the same source is its own tree.
    render(<Markdown content={content} allowImages={false} />);
    expect(parses.count).toBe(2);
});
