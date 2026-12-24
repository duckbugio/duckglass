import {render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {FilterOptionRow} from './FilterOptionRow';

it('keeps an accessory outside the choice, so pressing it does not choose the row', () => {
    const onChange = vi.fn();
    const onDetails = vi.fn();
    render(
        <FilterOptionRow
            option={{value: 'one', content: 'First'}}
            checked={false}
            onChange={onChange}
            accessory={
                <button type="button" onClick={onDetails}>
                    Details
                </button>
            }
        />,
    );
    const details = screen.getByRole('button', {name: 'Details'});
    expect(details.closest('label')).toBeNull();
    details.click();
    expect(onDetails).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
    screen.getByRole('checkbox', {name: 'First'}).click();
    expect(onChange).toHaveBeenCalledWith(true);
});
