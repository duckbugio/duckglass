import {createRef} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {expect, it, vi} from 'vitest';
import {Button as CoreButton} from '.';
import {Button, IconButton} from './Button';

it('exports one button implementation and forwards its native popup anchor', () => {
    expect(CoreButton).toBe(Button);
    const ref = createRef<HTMLElement>();
    render(<IconButton ref={ref} icon="search" aria-label="Search" />);
    expect(ref.current).toBe(screen.getByRole('button', {name: 'Search'}));
    expect(ref.current).toHaveClass('dg-ui-icon-button', 'dg-ui-icon-button--ghost');
});
it('submits on Enter once and retains its label while loading', async () => {
    const submit = vi.fn((event) => event.preventDefault());
    const {rerender} = render(
        <form onSubmit={submit}>
            <input aria-label="Name" />
            <Button type="submit">Create</Button>
        </form>,
    );
    await userEvent.setup().type(screen.getByRole('textbox'), 'Name{Enter}');
    expect(submit).toHaveBeenCalledTimes(1);
    rerender(<Button loading>Create</Button>);
    expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
    expect(screen.getByText('Create')).toBeVisible();
});
it('keeps modified clicks native and blocks every activation of disabled links', () => {
    const click = vi.fn();
    const key = vi.fn();
    const {rerender} = render(
        <Button href="/projects" onClick={click}>
            Projects
        </Button>,
    );
    const link = screen.getByRole('link', {name: 'Projects'});
    expect(fireEvent.click(link, {ctrlKey: true})).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
    click.mockClear();
    rerender(
        <Button href="/projects" disabled onClick={click} onKeyDown={key}>
            Projects
        </Button>,
    );
    expect(link).not.toHaveAttribute('href');
    expect(link).toHaveAttribute('aria-disabled', 'true');
    expect(link).toHaveAttribute('tabindex', '-1');
    expect(fireEvent.click(link)).toBe(false);
    expect(
        fireEvent(link, new MouseEvent('auxclick', {bubbles: true, cancelable: true, button: 1})),
    ).toBe(false);
    fireEvent.keyDown(link, {key: 'Enter'});
    expect(click).not.toHaveBeenCalled();
    expect(key).not.toHaveBeenCalled();
});

it('keeps Tab and Escape available when a focused link becomes disabled', async () => {
    const user = userEvent.setup();
    const {rerender} = render(
        <>
            <Button href="/projects">Projects</Button>
            <button>Next</button>
        </>,
    );
    const link = screen.getByRole('link');
    link.focus();
    rerender(
        <>
            <Button href="/projects" disabled>
                Projects
            </Button>
            <button>Next</button>
        </>,
    );
    expect(fireEvent.keyDown(link, {key: 'Escape'})).toBe(true);
    await user.tab();
    expect(screen.getByRole('button', {name: 'Next'})).toHaveFocus();
});

it('retains the same native-capable DOM button when loading changes', () => {
    const ref = createRef<HTMLElement>();
    const {rerender} = render(
        <Button ref={ref} native icon="plus">
            Create
        </Button>,
    );
    const button = screen.getByRole('button', {name: 'Create'});
    button.focus();
    rerender(
        <Button ref={ref} native icon="plus" loading>
            Create
        </Button>,
    );
    expect(screen.getByRole('button', {name: 'Create'})).toBe(button);
    expect(ref.current).toBe(button);
    rerender(
        <Button ref={ref} native icon="plus">
            Create
        </Button>,
    );
    expect(ref.current).toBe(button);
});
