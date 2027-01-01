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

it('grows with its text on request and always where it is a title or a message', () => {
    const {rerender} = render(<TextArea aria-label="Text" />);
    const input = screen.getByRole('textbox');
    expect(input).not.toHaveClass('dg-textarea--auto-grow');
    rerender(<TextArea aria-label="Text" autoGrow />);
    expect(input).toHaveClass('dg-textarea--auto-grow');
    rerender(<TextArea aria-label="Text" view="title" />);
    expect(input).toHaveClass('dg-textarea--title', 'dg-textarea--auto-grow');
    expect(input).not.toHaveAttribute('view');
});
