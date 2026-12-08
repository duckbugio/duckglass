import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {SideIsland, SideIslandHeader} from './SideIsland';

describe('SideIsland', () => {
    it('provides the shared title row used by every right island', () => {
        const {container} = render(
            <SideIsland>
                <SideIslandHeader title="Overview" />
                <div>Widget</div>
            </SideIsland>,
        );

        expect(container.firstElementChild).toHaveClass('dg-side-island');
        expect(screen.getByRole('heading', {level: 2, name: 'Overview'})).toHaveClass(
            'dg-side-island__title',
        );
    });

    it('preserves the Tasks heading level without changing the shared geometry', () => {
        render(
            <SideIsland>
                <SideIslandHeader title="Activity" headingLevel={3} />
            </SideIsland>,
        );

        expect(screen.getByRole('heading', {level: 3, name: 'Activity'})).toBeInTheDocument();
    });
});
