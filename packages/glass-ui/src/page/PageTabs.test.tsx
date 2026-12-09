import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {LayoutMediaProvider} from '../layout/layoutMediaContext';
import {NavigationProvider} from '../navigation/NavigationContext';
import {PageTabs} from './PageTabs';
import {Toolbar} from './Toolbar';

const ITEMS = [
    {id: 'incoming', title: 'To me', href: '/debts?tab=incoming'},
    {id: 'outgoing', title: 'I owe', href: '/debts?tab=outgoing'},
];

function renderToolbar(mobile: boolean, navigate = vi.fn()) {
    render(
        <NavigationProvider value={{navigate, linkProps: (href) => ({href})}}>
            <LayoutMediaProvider isMobileLayout={mobile}>
                <Toolbar>
                    <PageTabs value="incoming" items={ITEMS} aria-label="Debts" />
                    <button type="button">Period</button>
                </Toolbar>
            </LayoutMediaProvider>
        </NavigationProvider>,
    );
    return navigate;
}

describe('PageTabs', () => {
    it('draws nothing outside a Toolbar', () => {
        const {container} = render(<PageTabs value="a" items={[]} aria-label="Views" />);
        expect(container).toBeEmptyDOMElement();
    });

    it('leads the toolbar on desktop, outside the filter strip', () => {
        renderToolbar(false);
        const tabs = screen.getByRole('tablist', {name: 'Debts'});
        const stack = tabs.closest('.dg-toolbar-stack');
        expect(stack).toHaveClass('dg-rail-layout__toolbar');
        expect(stack).toHaveAttribute('data-tabs-layout', 'inline');
        expect(stack?.firstElementChild).toContainElement(tabs);
        expect(tabs.closest('.dg-toolbar')).toBeNull();
        expect(screen.getByRole('button', {name: 'Period'}).closest('.dg-toolbar')).not.toBeNull();
    });

    it('is a row of its own above the strip on a phone, never inside the native rail', () => {
        renderToolbar(true);
        const tabs = screen.getByRole('tablist', {name: 'Debts'});
        expect(tabs.closest('.dg-toolbar-stack')).toHaveAttribute('data-tabs-layout', 'row');
        expect(tabs.closest('[data-native-semantic-surface="filterRail"]')).toBeNull();
        const rail = document.querySelector('[data-native-semantic-surface="filterRail"]');
        expect(rail).toHaveClass('dg-toolbar');
        expect(rail).toContainElement(screen.getByRole('button', {name: 'Period'}));
    });

    it('makes each view a link, and a choice replaces the history entry', () => {
        const navigate = renderToolbar(false);
        const outgoing = screen.getByRole('tab', {name: 'I owe'});
        expect(outgoing).toHaveAttribute('href', '/debts?tab=outgoing');
        expect(screen.getByRole('tab', {name: 'To me'})).toHaveAttribute('aria-selected', 'true');
        fireEvent.click(outgoing);
        expect(navigate).toHaveBeenCalledWith('/debts?tab=outgoing', {replace: true});
        navigate.mockClear();
        fireEvent.click(screen.getByRole('tab', {name: 'To me'}));
        expect(navigate).not.toHaveBeenCalled();
    });

    it('keeps the toolbar as it was without views', () => {
        render(
            <Toolbar>
                <button type="button">Period</button>
            </Toolbar>,
        );
        expect(document.querySelector('.dg-toolbar-stack')).toBeNull();
        expect(document.querySelector('.dg-toolbar')).toHaveClass('dg-rail-layout__toolbar');
    });
});

describe('the frame under page views', () => {
    it('reserves the row of views above the strip, with or without filters', async () => {
        const {readFileSync} = await import('node:fs');
        const frame = readFileSync('src/page/PageFrame.scss', 'utf8');
        expect(frame).toMatch(
            /\.dg-rail-layout:has\(\.dg-toolbar-stack\[data-tabs-layout='row'\]\)\s*\{\s*--dg-page-tabs-row:/,
        );
        // Desktop overlay, phone overlay, and a phone strip with no controls.
        expect(
            frame.match(/var\(--dg-toolbar-block-size\) \+ var\(--dg-page-tabs-row, 0px\)/g),
        ).toHaveLength(2);
        expect(frame).toMatch(/--dg-overlay-toolbar-height: var\(--dg-page-tabs-row, 0px\);/);
    });
});
