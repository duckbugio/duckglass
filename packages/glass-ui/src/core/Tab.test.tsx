import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Tab, TabList} from './data';

describe('Tab navigation', () => {
    it('updates linked tabs in place on a regular click', () => {
        const onUpdate = vi.fn();
        render(
            <TabList value="articles" onUpdate={onUpdate}>
                <Tab value="sources" href="#sources">
                    Sources
                </Tab>
            </TabList>,
        );
        const tab = screen.getByRole('tab');
        expect(tab).toHaveAttribute('href', '#sources');
        expect(fireEvent.click(tab)).toBe(false);
        expect(onUpdate).toHaveBeenCalledWith('sources');
    });

    it.each([{metaKey: true}, {ctrlKey: true}, {shiftKey: true}, {button: 1}])(
        'preserves native link behavior for modified clicks: %j',
        (options) => {
            const onClick = vi.fn();
            render(
                <Tab value="sources" href="#sources" onClick={onClick}>
                    Sources
                </Tab>,
            );
            expect(fireEvent.click(screen.getByRole('tab'), options)).toBe(true);
            expect(onClick).not.toHaveBeenCalled();
        },
    );

    it('preserves standalone tab access when its parent owns navigation', () => {
        render(
            <Tab value="sources" selected={false}>
                Sources
            </Tab>,
        );
        expect(screen.getByRole('tab')).toHaveAttribute('tabindex', '0');
    });

    it('keeps a link navigable without an SPA handler', () => {
        render(
            <Tab value="sources" href="#sources">
                Sources
            </Tab>,
        );
        expect(fireEvent.click(screen.getByRole('tab'))).toBe(true);
    });

    it('keeps disabled tabs unavailable even when they have a destination', () => {
        const onClick = vi.fn();
        render(
            <Tab value="sources" href="#sources" disabled onClick={onClick}>
                Sources
            </Tab>,
        );
        const tab = screen.getByRole('tab');
        expect(tab).toBeDisabled();
        expect(tab).not.toHaveAttribute('href');
        fireEvent.click(tab);
        expect(onClick).not.toHaveBeenCalled();
    });
});

it.each(['horizontal', 'vertical'] as const)(
    'shares keyboard activation and disabled skipping (%s)',
    (orientation) => {
        const update = vi.fn();
        const {rerender} = render(
            <TabList value="a" onUpdate={update} orientation={orientation}>
                <Tab value="a">First</Tab>
                <Tab value="disabled" disabled>
                    Disabled
                </Tab>
                <Tab value="b">Last</Tab>
            </TabList>,
        );
        const first = screen.getByRole('tab', {name: 'First'});
        const last = screen.getByRole('tab', {name: 'Last'});
        expect(first).toHaveAttribute('tabindex', '0');
        expect(last).toHaveAttribute('tabindex', '-1');
        first.focus();
        fireEvent.keyDown(first, {key: orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight'});
        expect(last).toHaveFocus();
        expect(update).toHaveBeenLastCalledWith('b');
        fireEvent.keyDown(last, {key: 'Home'});
        expect(first).toHaveFocus();
        fireEvent.keyDown(first, {key: 'End'});
        expect(last).toHaveFocus();
        fireEvent.keyDown(last, {key: orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight'});
        expect(first).toHaveFocus();
        rerender(
            <TabList value="b" onUpdate={update} orientation={orientation}>
                <Tab value="a">First</Tab>
                <Tab value="b">Last</Tab>
            </TabList>,
        );
        expect(screen.getByRole('tab', {name: 'Last'})).toHaveAttribute('tabindex', '0');
    },
);
