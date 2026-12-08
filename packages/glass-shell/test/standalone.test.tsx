import {render, screen} from '@testing-library/react';
import {compileString} from 'sass-embedded';
import {expect, it} from 'vitest';
import {SHELL_CANVAS_CLASS, StandalonePage} from '../src';
import {renderApp} from './render';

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

it('paints a standalone page on the shell canvas, as the launch screen and the app', () => {
    const {css} = compileString(`@use 'src/styles/standalone';`, {loadPaths: [process.cwd()]});
    const page = /\.dg-standalone-page\s*\{([^{}]*)/.exec(css)?.[1] ?? '';
    expect(page).toMatch(/background:\s*var\(--dg-shell-canvas\)/);
});

it('keeps the shell canvas on <html> while a standalone route is shown', async () => {
    renderApp('/login');
    await screen.findByRole('button', {name: /sign in/i});
    expect(document.documentElement).toHaveClass(SHELL_CANVAS_CLASS);
});
