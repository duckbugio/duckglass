import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {RailLayout} from './RailLayout';
import {useNativeGlassSurface} from '../native/useNativeGlassSurface';

vi.mock('../native/useNativeGlassSurface', () => ({useNativeGlassSurface: vi.fn(() => false)}));

const renderLayout = (open: boolean, onToggle = vi.fn()) =>
    render(
        <RailLayout
            island={<div>Overview</div>}
            islandId="overview"
            open={open}
            isMobile={false}
            isCompactTablet={false}
            width={280}
            label="Show sidebar"
            attention
            attentionLabel="New changes are available"
            filterActive
            filterActiveLabel="Filter is active"
            toggleIcon={() => <span>Toggle</span>}
            onToggle={onToggle}
            onWidthChange={vi.fn()}
            onResizingChange={vi.fn()}
        >
            <main>Workspace</main>
        </RailLayout>,
    );

describe('RailLayout', () => {
    it('grows a left rail toward the workspace when pressing ArrowRight', () => {
        const onWidthChange = vi.fn();
        const {container} = render(
            <RailLayout
                side="left"
                island={<div>Chats</div>}
                islandId="chats"
                open
                isMobile={false}
                isCompactTablet={false}
                width={280}
                label="Hide chats"
                toggleIcon={() => <span>Toggle</span>}
                onToggle={vi.fn()}
                onWidthChange={onWidthChange}
                onResizingChange={vi.fn()}
            >
                <main>Conversation</main>
            </RailLayout>,
        );
        expect(container.firstElementChild).toHaveClass('dg-rail-layout--left');
        expect(vi.mocked(useNativeGlassSurface).mock.lastCall?.[1].items[0].symbol).toBe(
            'sidebar.left',
        );
        fireEvent.keyDown(screen.getByRole('separator'), {key: 'ArrowRight'});
        expect(onWidthChange).toHaveBeenCalledWith(288);
        expect(screen.getByRole('button', {name: 'Hide chats'})).toHaveAttribute(
            'aria-controls',
            'chats',
        );
    });

    it('reserves the shared toolbar slot only when the desktop toggle exists', () => {
        const {container, rerender} = renderLayout(false);
        const root = container.querySelector('.dg-rail-layout');

        expect(root).toHaveClass('dg-rail-layout--toggle-enabled');

        rerender(
            <RailLayout
                island={<div>Overview</div>}
                islandId="overview"
                open={false}
                isMobile
                isCompactTablet={false}
                width={280}
                label="Show sidebar"
                toggleIcon={() => <span>Toggle</span>}
                onToggle={vi.fn()}
                onWidthChange={vi.fn()}
                onResizingChange={vi.fn()}
            >
                <main>Workspace</main>
            </RailLayout>,
        );

        expect(root).not.toHaveClass('dg-rail-layout--toggle-enabled');
        expect(screen.queryByRole('button', {name: 'Show sidebar'})).not.toBeInTheDocument();
    });

    it('owns its toggle geometry without requiring route-specific classes', () => {
        const {container} = renderLayout(false);
        const shell = container.querySelector('.dg-rail-layout__toggle-shell');
        const toggle = container.querySelector('.dg-rail-layout__toggle');

        expect(shell).toHaveClass('dg-rail-layout__toggle-shell');
        expect(toggle).toHaveClass('dg-rail-layout__toggle');
        expect(toggle).toHaveAttribute('data-ui-token-role', 'dg-control-material');
        expect(vi.mocked(useNativeGlassSurface).mock.lastCall?.[1].items[0].symbol).toBe(
            'sidebar.right',
        );
    });

    it('exposes the shared toolbar-overlay geometry mode', () => {
        const {container} = render(
            <RailLayout
                island={<div>Overview</div>}
                islandId="overview"
                open={false}
                isMobile={false}
                isCompactTablet={false}
                width={280}
                label="Show sidebar"
                toolbarOverlay
                toggleIcon={() => <span>Toggle</span>}
                onToggle={vi.fn()}
                onWidthChange={vi.fn()}
                onResizingChange={vi.fn()}
            >
                <main>Workspace</main>
            </RailLayout>,
        );

        expect(container.firstElementChild).toHaveClass('dg-rail-layout--toolbar-overlay');
    });

    it('shows independent attention and filter indicators only while collapsed', () => {
        const {container, rerender} = renderLayout(false);
        expect(vi.mocked(useNativeGlassSurface).mock.lastCall?.[1].items[0]).toMatchObject({
            indicators: ['accent', 'attention'],
            title: 'Show sidebar. New changes are available. Filter is active',
        });
        expect(vi.mocked(useNativeGlassSurface).mock.lastCall?.[2]).toBe(true);

        expect(
            container.querySelector('.dg-rail-layout__indicator--attention'),
        ).toBeInTheDocument();
        expect(container.querySelector('.dg-rail-layout__indicator--filter')).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'Show sidebar. New changes are available. Filter is active',
            }),
        ).toBeInTheDocument();

        rerender(
            <RailLayout
                island={<div>Overview</div>}
                islandId="overview"
                open
                isMobile={false}
                isCompactTablet={false}
                width={280}
                label="Hide sidebar"
                attention
                filterActive
                toggleIcon={() => <span>Toggle</span>}
                onToggle={vi.fn()}
                onWidthChange={vi.fn()}
                onResizingChange={vi.fn()}
            >
                <main>Workspace</main>
            </RailLayout>,
        );

        expect(container.querySelector('.dg-rail-layout__indicators')).toBeNull();
        expect(vi.mocked(useNativeGlassSurface).mock.lastCall?.[1].items[0].indicators).toEqual([]);
        expect(vi.mocked(useNativeGlassSurface).mock.lastCall?.[2]).toBe(true);
    });

    it('keeps the entire toggle button interactive', () => {
        const onToggle = vi.fn();
        renderLayout(false, onToggle);

        fireEvent.click(screen.getByRole('button'));

        expect(onToggle).toHaveBeenCalledOnce();
    });

    it('keeps content flush by default and exposes bottom spacing through the component API', () => {
        const {container, rerender} = renderLayout(false);
        const root = container.querySelector<HTMLElement>('.dg-rail-layout');

        expect(root?.style.getPropertyValue('--dg-bottom-inset')).toBe('0px');

        rerender(
            <RailLayout
                island={<div>Overview</div>}
                islandId="overview"
                open={false}
                isMobile
                isCompactTablet={false}
                width={280}
                label="Show sidebar"
                toggleIcon={() => <span>Toggle</span>}
                workspaceBottomInset={16}
                onToggle={vi.fn()}
                onWidthChange={vi.fn()}
                onResizingChange={vi.fn()}
            >
                <div>Workspace</div>
            </RailLayout>,
        );

        expect(root?.style.getPropertyValue('--dg-bottom-inset')).toBe('16px');
    });

    it('removes the rail controls and island when the surface disables the rail', () => {
        const {container} = render(
            <RailLayout
                island={<div>Overview</div>}
                islandId="overview"
                enabled={false}
                open
                isMobile={false}
                isCompactTablet={false}
                width={280}
                label="Hide sidebar"
                toggleIcon={() => <span>Toggle</span>}
                onToggle={vi.fn()}
                onWidthChange={vi.fn()}
                onResizingChange={vi.fn()}
            >
                <main>Workspace</main>
            </RailLayout>,
        );

        expect(container.querySelector('.dg-rail-layout')).toHaveClass('dg-rail-layout--closed');
        expect(container.querySelector('.dg-rail-layout')).not.toHaveClass(
            'dg-rail-layout--toggle-enabled',
        );
        expect(screen.queryByRole('button', {name: 'Hide sidebar'})).not.toBeInTheDocument();
        expect(screen.queryByText('Overview')).not.toBeInTheDocument();
    });
});
