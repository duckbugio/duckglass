import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {SheetSection} from './SheetSection';

describe('SheetSection', () => {
    it('names its group', () => {
        const {container} = render(<SheetSection title="Details">x</SheetSection>);
        expect(container.querySelector('h3')?.textContent).toBe('Details');
    });

    it('is a bare group with no title: no empty header', () => {
        const {container} = render(<SheetSection>lead</SheetSection>);
        expect(container.querySelector('header')).toBeNull();
        expect(container.querySelector('.dg-sheet-group')?.textContent).toBe('lead');
    });
});
