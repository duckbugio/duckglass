import {icons} from '@duckbugio/glass-icons';
import {fireEvent, render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {FloatingMenu} from './FloatingMenu';

const scrollTo = (element: HTMLElement, scrollTop: number) =>
    fireEvent.scroll(element, {target: {scrollTop}});

it('says its help until the page is scrolled, then keeps the name for a reader', () => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.testid === 'code' ? 100 : 800;
    });
    render(
        <>
            <div data-testid="page" />
            <pre data-testid="code" />
            <FloatingMenu label="Explain" icon={icons.sparkles} items={[]} />
        </>,
    );
    const button = screen.getByRole('button', {name: 'Explain'});
    const menu = button.closest('.dg-floating-menu');
    scrollTo(screen.getByTestId('code'), 50);
    expect(menu).not.toHaveAttribute('data-reading');
    scrollTo(screen.getByTestId('page'), 50);
    expect(menu).toHaveAttribute('data-reading');
    expect(button).toHaveAccessibleName('Explain');
    scrollTo(screen.getByTestId('page'), 0);
    expect(menu).not.toHaveAttribute('data-reading');
});

it('opens its actions', () => {
    const action = vi.fn();
    render(
        <FloatingMenu
            label="Explain"
            icon={icons.sparkles}
            items={[{id: 'why', text: 'Why?', action}]}
        />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Explain'}));
    fireEvent.click(screen.getByRole('menuitem', {name: 'Why?'}));
    expect(action).toHaveBeenCalledTimes(1);
});
