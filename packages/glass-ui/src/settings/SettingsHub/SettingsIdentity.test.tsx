import {cleanup, render} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import {SettingsIdentity} from './SettingsIdentity';

vi.mock('../../components/Avatar', () => ({Avatar: () => <span data-ui-avatar />}));
afterEach(cleanup);

const identity = (props: {subtitle?: string; subtitleLoading?: boolean}) =>
    render(<SettingsIdentity kind="organizations" entityId="org" name="Acme" {...props} />);

it('holds the subtitle line while it loads, then shows the subtitle', () => {
    const {container, rerender} = identity({subtitleLoading: true});
    expect(container.querySelector('.dg-settings-identity__subtitle-skeleton')).not.toBeNull();
    rerender(
        <SettingsIdentity
            kind="organizations"
            entityId="org"
            name="Acme"
            subtitle="Business"
            subtitleLoading
        />,
    );
    expect(container.querySelector('.dg-settings-identity__subtitle-skeleton')).toBeNull();
    expect(container.textContent).toContain('Business');
});

it('leaves no line when there is no subtitle to wait for', () => {
    const {container} = identity({});
    expect(container.querySelector('.dg-settings-identity__subtitle-skeleton')).toBeNull();
});
