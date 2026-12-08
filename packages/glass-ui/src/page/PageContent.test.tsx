import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {PageContent} from './PageContent';

describe('PageContent', () => {
    it('provides the shared full-bleed content region', () => {
        const {container} = render(<PageContent className="page-content">Board</PageContent>);
        const content = container.firstElementChild;

        expect(content).toHaveClass('dg-page-content', 'page-content');
        expect(content?.tagName).toBe('DIV');
    });
});
