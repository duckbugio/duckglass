import {act, fireEvent, render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {LayoutMediaProvider} from '../../layout/layoutMediaContext';
import {MobileHeaderLeadProvider, useActiveMobileHeaderLead} from '../../layout/headerLeadContext';
import {MemoryNavigation} from '../../../test/navigation';
import {BackLink} from './BackLink';

vi.mock('../../native/useNativeGlassControl', () => ({useNativeGlassControl: vi.fn(() => ({}))}));
it.each(['web', 'native'])('keeps a real Back href and routes %s activation', (kind) => {
    render(
        <MemoryNavigation initial="/detail">
            {(location) => (
                <>
                    <BackLink to="/projects" />
                    <output>{location}</output>
                </>
            )}
        </MemoryNavigation>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/projects');
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({
        symbol: 'chevron.left',
    });
    if (kind === 'web') fireEvent.click(link);
    else {
        const control = vi.mocked(useNativeGlassControl).mock.lastCall?.[1];
        if (!control) throw new Error('Native Back was not configured');
        act(() => control.onActivate({surfaceId: 'back', itemId: 'action'}));
    }
    expect(screen.getByRole('status').textContent).toBe('/projects');
});

it('becomes the mobile header lead instead of a toolbar button on a phone', () => {
    const Lead = () => <output>{useActiveMobileHeaderLead()?.backHref ?? 'none'}</output>;
    render(
        <LayoutMediaProvider isMobileLayout>
            <MobileHeaderLeadProvider>
                <BackLink to="/calls" />
                <Lead />
            </MobileHeaderLeadProvider>
        </LayoutMediaProvider>,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('/calls');
});
