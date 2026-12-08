import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FilterMenu} from '../FilterMenu/FilterMenu';
import {Persons} from '../../lib/icons';
import {t} from '../../intl';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Filters} from './FilterBar';

let available = 420;
let measure: (() => void) | undefined;

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('Filters capacity', () => {
    it.each([400, 0])('groups controls with measured width %s and preserves selection', (width) => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.classList.contains('dg-filters') ? available : 0;
        });
        vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.classList.contains('dg-filter-bar__controls') ? width : 100;
        });
        vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.classList.contains('dg-filter-bar__controls') ? 400 : 0;
        });
        vi.stubGlobal(
            'ResizeObserver',
            class {
                callback: () => void;
                constructor(callback: () => void) {
                    this.callback = callback;
                }
                observe(node: HTMLElement) {
                    if (node.classList.contains('dg-filters')) measure = this.callback;
                }
                disconnect() {}
            },
        );
        const onChange = vi.fn();
        render(
            <Filters activeCount={1}>
                <label>
                    State
                    <input type="checkbox" checked onChange={onChange} />
                </label>
                <button type="button">Author</button>
            </Filters>,
        );
        expect(screen.queryByRole('button', {name: '1 filter selected'})).toBeNull();
        expect(screen.getByRole('checkbox')).toBeChecked();

        available = 300;
        act(() => measure?.());
        expect(screen.queryByRole('checkbox')).toBeNull();
        const trigger = screen.getByRole('button', {name: '1 filter selected'});
        fireEvent.click(trigger);
        const panel = screen.getByRole('dialog', {name: 'Filters'});
        expect(within(panel).getByRole('checkbox')).toBeChecked();
        fireEvent.click(within(panel).getByRole('checkbox'));
        expect(onChange).toHaveBeenCalledOnce();

        available = 420;
        act(() => measure?.());
        expect(screen.getByRole('dialog')).toBe(panel);
        expect(within(panel).getByRole('checkbox')).toBeChecked();
        fireEvent.keyDown(panel, {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.getByRole('checkbox')).toBeChecked();
        expect(screen.getByRole('button', {name: 'Author'})).toBeVisible();
    });
});

it('keeps nested keyboard filters open across pointer leave and restores focus on resize', async () => {
    available = 300;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.classList.contains('dg-filters') ? available : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.classList.contains('dg-filter-bar__controls') ? 400 : 100;
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            private callback: () => void;
            constructor(callback: () => void) {
                this.callback = callback;
            }
            observe(node: HTMLElement) {
                if (node.classList.contains('dg-filters')) measure = this.callback;
            }
            disconnect() {}
        },
    );
    const user = userEvent.setup();
    render(
        <Filters>
            <FilterMenu
                label="Status"
                icon={Persons}
                value={['active']}
                options={[{value: 'active', content: 'Active'}]}
                onChange={vi.fn()}
            />
        </Filters>,
    );
    const trigger = screen.getByRole('button', {name: t('filters.all')});
    trigger.focus();
    await user.keyboard('{Enter}');
    const summary = within(screen.getByRole('dialog'))
        .getByText('Status', {selector: 'summary span'})
        .closest('summary');
    await waitFor(() => expect(summary).toHaveFocus());
    fireEvent.click(summary as HTMLElement, {detail: 0});
    await waitFor(() => expect(screen.getByRole('checkbox')).toHaveFocus());
    fireEvent.pointerLeave(screen.getByRole('dialog'), {pointerType: 'mouse'});
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.getByRole('checkbox')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(summary).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() =>
        expect(
            within(screen.getByRole('dialog'))
                .getByText('Status', {selector: 'summary span'})
                .closest('summary'),
        ).toHaveFocus(),
    );
    available = 600;
    act(() => measure?.());
    expect(screen.getByRole('dialog')).toBeVisible();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Status', {selector: 'summary span'}).closest('summary')).toHaveFocus();
});
