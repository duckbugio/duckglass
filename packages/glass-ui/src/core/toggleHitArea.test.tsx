import {readFileSync} from 'node:fs';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {FilterOptionRow} from '../filters/FilterOptionRow/FilterOptionRow';
import {Checkbox, Switch} from './index';

/** The declarations of the first rule whose selector list is exactly `selector`. */
const rule = (file: string, selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
    return new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`, 'm').exec(
        readFileSync(file, 'utf8'),
    )?.[1];
};

describe('the hidden input of a toggle', () => {
    it('covers the whole control, so a pointer lands on the input and nothing intercepts it', () => {
        for (const [file, selector] of [
            ['src/core/core.scss', '.dg-check input, .dg-radio input, .dg-switch input'],
            ['src/filters/FilterOptionRow/FilterOptionRow.scss', '.dg-filter-menu-option input'],
        ]) {
            const body = rule(file, selector);
            expect(body, selector).toMatch(/inset:\s*0/);
            expect(body, selector).toMatch(/width:\s*100%/);
            expect(body, selector).toMatch(/height:\s*100%/);
            expect(body, selector).toMatch(/z-index:\s*1/);
            expect(body, selector).not.toMatch(/pointer-events:\s*none/);
        }
        expect(
            rule('src/filters/FilterOptionRow/FilterOptionRow.scss', '.dg-filter-menu-option'),
        ).toMatch(/position:\s*relative/);
    });

    it('is a switch for a Switch, toggled by a click on the input itself', () => {
        const update = vi.fn();
        render(<Switch content="Subscription" onUpdate={update} />);
        const input = screen.getByRole('switch', {name: 'Subscription'});
        fireEvent.click(input);
        expect(update).toHaveBeenCalledWith(true);
    });

    it('keeps a Checkbox a checkbox', () => {
        render(<Checkbox content="Agree" />);
        expect(screen.getByRole('checkbox', {name: 'Agree'})).toBeInTheDocument();
    });

    it('names a filter option row by its content', () => {
        const change = vi.fn();
        render(
            <FilterOptionRow
                option={{value: 'paid', content: 'Paid'}}
                checked={false}
                onChange={change}
            />,
        );
        fireEvent.click(screen.getByRole('checkbox', {name: 'Paid'}));
        expect(change).toHaveBeenCalledWith(true);
    });
});
