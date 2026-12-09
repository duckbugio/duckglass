import {fireEvent, render, screen, within} from '@testing-library/react';
import type {ReactNode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {MemoryNavigation} from '../../../test/navigation';
import {LayoutMediaProvider} from '../../layout/layoutMediaContext';
import {PageLeadContext} from '../../layout/pageLeadContext';
import {SettingsLayerContext} from '../../layout/settingsLayerContext';
import {Toolbar} from '../Toolbar';
import {BackLink} from './BackLink';

vi.mock('../../native/useNativeGlassControl', () => ({useNativeGlassControl: vi.fn(() => ({}))}));

const lead = {backHref: '/profile', title: 'Contacts'};

function renderToolbar(
    children: ReactNode,
    {mobile = false, wrap = (node: ReactNode) => node} = {},
) {
    return render(
        <MemoryNavigation initial="/profile/contacts">
            {(location) => (
                <LayoutMediaProvider isMobileLayout={mobile}>
                    <PageLeadContext value={lead}>
                        {wrap(<Toolbar>{children}</Toolbar>)}
                    </PageLeadContext>
                    <output>{location}</output>
                </LayoutMediaProvider>
            )}
        </MemoryNavigation>,
    );
}

describe('the lead of a desktop toolbar', () => {
    it('starts the row with Back to the parent and the title', () => {
        const {container} = renderToolbar(<button type="button">Add</button>);
        const row = container.querySelector('.dg-toolbar') as HTMLElement;
        const first = row.firstElementChild as HTMLElement;
        expect(first).toHaveClass('dg-toolbar__lead');
        expect(within(first).getByRole('heading', {level: 1})).toHaveTextContent('Contacts');
        fireEvent.click(within(first).getByRole('link', {name: 'Back'}));
        expect(screen.getByRole('status')).toHaveTextContent('/profile');
    });

    it("takes the page's own Back in place of its own", () => {
        const onBack = vi.fn();
        renderToolbar(<BackLink to="/home" label="Home" onBack={onBack} />);
        const links = screen.getAllByRole('link');
        expect(links).toHaveLength(1);
        expect(links[0]).toHaveAttribute('href', '/home');
        expect(links[0]).toHaveAccessibleName('Home');
        fireEvent.click(links[0]);
        expect(onBack).toHaveBeenCalledTimes(1);
    });

    it('is left to the header on a phone and to the layer in a settings layer', () => {
        const phone = renderToolbar(<span>Add</span>, {mobile: true});
        expect(phone.container.querySelector('.dg-toolbar__lead')).toBeNull();
        phone.unmount();
        const layer = renderToolbar(<span>Add</span>, {
            wrap: (node) => (
                <SettingsLayerContext value={{label: 'Settings'}}>{node}</SettingsLayerContext>
            ),
        });
        expect(layer.container.querySelector('.dg-toolbar__lead')).toBeNull();
    });
});
