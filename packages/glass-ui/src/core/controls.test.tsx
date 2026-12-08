import {useState} from 'react';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {TextArea, TextInput} from './controls';

it('clears onChange-controlled input, retains focus, and submits the new value', async () => {
    const change = vi.fn();
    function Form() {
        const [value, setValue] = useState('Existing');
        return (
            <form>
                <TextInput
                    name="name"
                    label="Name"
                    value={value}
                    hasClear
                    onChange={(event) => {
                        change(event.currentTarget.value);
                        setValue(event.currentTarget.value);
                    }}
                />
            </form>
        );
    }
    const {container} = render(<Form />);
    await userEvent.setup().click(screen.getByRole('button', {name: 'Clear'}));
    expect(change).toHaveBeenCalledWith('');
    expect(screen.getByRole('textbox', {name: 'Name'})).toHaveValue('');
    expect(screen.getByRole('textbox', {name: 'Name'})).toHaveFocus();
    expect(new FormData(container.querySelector('form') ?? undefined).get('name')).toBe('');
});
it('clears uncontrolled fields and updates their submitted FormData', async () => {
    const update = vi.fn();
    const {container} = render(
        <form>
            <TextInput
                name="name"
                label="Name"
                defaultValue="Existing"
                hasClear
                onUpdate={update}
            />
        </form>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', {name: 'Clear'}));
    expect(update).toHaveBeenLastCalledWith('');
    expect(new FormData(container.querySelector('form') ?? undefined).get('name')).toBe('');
    await user.type(screen.getByRole('textbox', {name: 'Name'}), 'New');
    expect(screen.getByRole('button', {name: 'Clear'})).toBeVisible();
});

it('preserves external form labels and keeps validation text out of the field name', () => {
    render(
        <>
            <label>
                Name
                <TextInput placeholder="For example, Alex" />
            </label>
            <TextInput label="Project" value="Duplicate" error="Already used" readOnly />
        </>,
    );
    expect(screen.getByRole('textbox', {name: 'Name'})).toBeVisible();
    const project = screen.getByRole('textbox', {name: 'Project'});
    expect(project).toHaveAccessibleDescription('Already used');
    expect(project).toHaveAttribute('aria-invalid', 'true');
});

it('preserves explicit field names when visible labels contain extra content', () => {
    render(
        <>
            <TextInput label="Visible label and help" aria-label="Explicit input" />
            <TextArea label="Visible label and help" aria-label="Explicit textarea" />
        </>,
    );
    expect(screen.getByRole('textbox', {name: 'Explicit input'})).toBeVisible();
    expect(screen.getByRole('textbox', {name: 'Explicit textarea'})).toBeVisible();
});
