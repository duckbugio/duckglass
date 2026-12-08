import {render, screen} from '@testing-library/react';
import {expect, it} from 'vitest';
import {StandalonePage} from '../src';

it('frames a standalone page in a centred panel with its slots', () => {
    const {container} = render(
        <StandalonePage header="Brand" notice="Link expired" secondary="Sign up" footer="Terms">
            <button>Sign in</button>
        </StandalonePage>,
    );
    const panel = container.querySelector('main.dg-standalone-page > .dg-standalone-page__panel');
    expect(panel).not.toBeNull();
    expect(panel?.firstElementChild?.textContent).toBe('Link expired');
    expect(panel?.lastElementChild?.textContent).toBe('Sign up');
    expect(screen.getByRole('button', {name: 'Sign in'}).parentElement).toBe(panel);
    expect(container.querySelector('.dg-standalone-page__footer')?.textContent).toBe('Terms');
});
