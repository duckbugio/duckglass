import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {TextArea} from './controls';

it('associates its visible label with the textarea and retains the update/read-only contract', async () => {
    const update = vi.fn();
    const {rerender} = render(
        <TextArea label="Instructions" defaultValue="Help" onUpdate={update} />,
    );
    const input = screen.getByRole('textbox', {name: 'Instructions'});
    await userEvent.setup().type(input, '!');
    expect(update).toHaveBeenLastCalledWith('Help!');
    rerender(<TextArea label="Instructions" value="Protected" readOnly onUpdate={update} />);
    update.mockClear();
    await userEvent.setup().type(input, '!');
    expect(input).toHaveValue('Protected');
    expect(update).not.toHaveBeenCalled();
});
