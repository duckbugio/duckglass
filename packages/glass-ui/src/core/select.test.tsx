import {icons} from '@duckbugio/glass-icons';
import {useState} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {Select} from './select';
import {LayoutMediaProvider} from '../layout/layoutMediaContext';

it('propagates controlled server search and keeps returned options available', async () => {
    const search = vi.fn();
    const select = vi.fn();
    function Example() {
        const [filter, setFilter] = useState('');
        return (
            <Select
                label="Project"
                filterable
                filter={filter}
                filterPlaceholder="Search projects"
                onFilterChange={(value) => {
                    search(value);
                    setFilter(value);
                }}
                filterOption={() => true}
                options={
                    filter
                        ? [{value: 'remote', content: 'Server match'}]
                        : [{value: 'first', content: 'First page'}]
                }
                onUpdate={select}
            />
        );
    }
    render(<Example />);
    const user = userEvent.setup();
    await user.type(screen.getByRole('textbox', {name: 'Search projects'}), 'beyond page 1');
    expect(search).toHaveBeenLastCalledWith('beyond page 1');
    await user.selectOptions(screen.getByRole('combobox', {name: 'Project'}), 'remote');
    expect(select).toHaveBeenCalledWith(['remote']);
});

it('keeps native option labels, disabled choices and an external label when migrating shared selectors', async () => {
    const change = vi.fn();
    render(
        <>
            <label htmlFor="employee">Employee</label>
            <Select id="employee" value={['existing']} onUpdate={change}>
                <option value="">None</option>
                <>
                    <option value="existing">Current employee</option>
                    <option value="disabled" disabled>
                        Unavailable
                    </option>
                </>
                <option value="new">New employee</option>
            </Select>
        </>,
    );
    const select = screen.getByRole('combobox', {name: 'Employee'});
    expect(select).toHaveValue('existing');
    expect(screen.getByRole('option', {name: 'Unavailable'})).toBeDisabled();
    await userEvent.setup().selectOptions(select, 'new');
    expect(change).toHaveBeenLastCalledWith(['new']);
});

it.each([false, true])(
    'clears the controlled selection and restores focus (multiple=%s)',
    async (multiple) => {
        const commit = vi.fn();
        function Field() {
            const [value, setValue] = useState(['first']);
            return (
                <Select
                    label="Assignee"
                    multiple={multiple}
                    hasClear
                    value={value}
                    options={[{value: 'first', content: 'First'}]}
                    onUpdate={(next) => {
                        commit(next);
                        setValue(next);
                    }}
                />
            );
        }
        render(<Field />);
        const user = userEvent.setup();
        const select = screen.getByRole(multiple ? 'listbox' : 'combobox', {name: 'Assignee'});
        screen.getByRole('button', {name: 'Clear'}).focus();
        await user.keyboard('{Enter}');
        expect(commit).toHaveBeenCalledExactlyOnceWith([]);
        expect(select).toHaveFocus();
        expect(screen.queryByRole('button', {name: 'Clear'})).not.toBeInTheDocument();
    },
);

it.each([{disabled: true}, {loading: true}])(
    'does not clear an unavailable selection: %j',
    async (state) => {
        const commit = vi.fn();
        render(
            <Select
                {...state}
                hasClear
                value={['first']}
                onUpdate={commit}
                options={[{value: 'first', content: 'First'}]}
            />,
        );
        const clear = screen.getByRole('button', {name: 'Clear'});
        expect(clear).toBeDisabled();
        await userEvent.setup().click(clear);
        expect(commit).not.toHaveBeenCalled();
    },
);

it('opens list filters in the mobile sheet and applies the selected option', async () => {
    const change = vi.fn();
    render(
        <LayoutMediaProvider isMobileLayout>
            <Select
                filterSheet
                placeholder="Status"
                value={['open']}
                options={[
                    {value: 'open', content: 'Open'},
                    {value: 'closed', content: 'Closed'},
                ]}
                onUpdate={change}
            />
        </LayoutMediaProvider>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', {name: 'Status'}));
    expect(screen.getByRole('dialog', {name: 'Status'})).toBeVisible();
    expect(screen.getByRole('radio', {name: 'Open'})).toBeChecked();
    await user.click(screen.getByRole('radio', {name: 'Closed'}));
    expect(change).toHaveBeenCalledWith(['closed']);
    expect(screen.queryByRole('dialog', {name: 'Status'})).not.toBeInTheDocument();
});

it('leads each choice in the mobile sheet with its icon', async () => {
    render(
        <LayoutMediaProvider isMobileLayout>
            <Select
                filterSheet
                placeholder="Theme"
                value={['light']}
                options={[
                    {value: 'light', content: 'Light', icon: icons.sun},
                    {value: 'dark', content: 'Dark', icon: icons.moon},
                ]}
                onUpdate={vi.fn()}
            />
        </LayoutMediaProvider>,
    );
    await userEvent.setup().click(screen.getByRole('button', {name: 'Theme'}));
    const choice = screen.getByRole('radio', {name: 'Dark'}).closest('label');
    expect(choice?.querySelector('.dg-filter-option-icon svg')).not.toBeNull();
});
