import {cleanup, render, screen} from '@testing-library/react';
import {afterEach, expect, it} from 'vitest';
import {FeatureState} from './FeatureState';

afterEach(cleanup);

it('announces progress as a busy status and failure as an alert', () => {
    const {rerender} = render(<FeatureState tone="progress" icon="i" title="Preparing" />);
    expect(screen.getByRole('status', {name: ''})).toHaveAttribute('aria-busy', 'true');
    rerender(
        <FeatureState
            tone="danger"
            icon="i"
            title="Failed"
            action={<button type="button">Retry</button>}
        />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Failed');
    expect(screen.getByRole('button', {name: 'Retry'})).toBeVisible();
});

it('says why a feature is off without an action', () => {
    render(<FeatureState icon="i" title="Not recorded" description="Turn recording on." />);
    expect(screen.getByRole('status')).toHaveTextContent('Not recordedTurn recording on.');
    expect(screen.queryByRole('button')).toBeNull();
});
