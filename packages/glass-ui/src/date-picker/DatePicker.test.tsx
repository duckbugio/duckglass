import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {DatePicker} from './index';

const input = () => document.querySelector('input[type="date"]');

describe('DatePicker', () => {
    it('takes its name from aria-label before the placeholder', () => {
        render(<DatePicker aria-label="Due date" placeholder="Pick a day" />);
        expect(input()).toHaveAttribute('aria-label', 'Due date');
    });

    it('takes aria-labelledby', () => {
        render(<DatePicker aria-labelledby="due" placeholder="Pick a day" />);
        expect(input()).toHaveAttribute('aria-labelledby', 'due');
        expect(input()).not.toHaveAttribute('aria-label');
    });

    it('falls back to the placeholder', () => {
        render(<DatePicker placeholder="Pick a day" />);
        expect(input()).toHaveAttribute('aria-label', 'Pick a day');
    });
});
