import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {ItemCardList, ItemCardTwoRows} from './ItemCardTwoRows';

describe('item card keyboard actions', () => {
    it('does not open the card when a nested action receives Enter or Space', () => {
        const onCardClick = vi.fn();
        render(
            <ItemCardTwoRows
                title="Employee"
                onCardClick={onCardClick}
                actions={<button type="button">Toggle role</button>}
            >
                Details
            </ItemCardTwoRows>,
        );
        const action = screen.getByRole('button', {name: 'Toggle role'});
        fireEvent.keyDown(action, {key: 'Enter'});
        fireEvent.keyDown(action, {key: ' '});
        expect(onCardClick).not.toHaveBeenCalled();
        fireEvent.keyDown(screen.getByRole('button', {name: /^Employee/}), {key: 'Enter'});
        expect(onCardClick).toHaveBeenCalledTimes(1);
    });
});

it('draws no empty card for a list without items', () => {
    const {container, rerender} = render(<ItemCardList>{[]}</ItemCardList>);
    expect(container).toBeEmptyDOMElement();
    rerender(<ItemCardList>{[<p key="a">Item</p>]}</ItemCardList>);
    expect(container.querySelector('.dg-item-card-list')).toHaveTextContent('Item');
});
