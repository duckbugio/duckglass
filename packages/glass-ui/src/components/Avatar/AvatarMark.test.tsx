import {cleanup, render} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {AvatarMark} from './AvatarMark';

afterEach(cleanup);

describe('AvatarMark: one rule for the corner (build 1362)', () => {
    it('has no badge for done or canceled work', () => {
        const {container} = render(<AvatarMark name="Дак" state="quiet" label="Завершён" />);
        expect(container.querySelector('.dg-avatar-mark__state')).toBeNull();
        expect(container.querySelector('.dg-avatar-mark')).toHaveAttribute(
            'aria-label',
            'Завершён',
        );
    });

    it('pulses while running, warns in yellow, errs in red, locks dimmed', () => {
        const running = render(<AvatarMark name="Дак" state="running" />);
        expect(running.container.querySelector('.dg-avatar-mark__pulse')).toBeTruthy();
        running.unmount();
        const warning = render(<AvatarMark name="Дак" state="attention" />);
        expect(
            warning.container.querySelector('.dg-avatar-mark__state')?.getAttribute('style'),
        ).toContain('--dg-text-warning');
        warning.unmount();
        const error = render(<AvatarMark name="Дак" state="error" />);
        expect(
            error.container.querySelector('.dg-avatar-mark__state')?.getAttribute('style'),
        ).toContain('--dg-text-danger');
        error.unmount();
        const locked = render(<AvatarMark name="Дак" state="locked" />);
        expect(locked.container.querySelector('.dg-avatar-mark')).toHaveAttribute(
            'data-state',
            'locked',
        );
    });
});
