import {type GlassIcon, icons} from '@duckbugio/glass-icons';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {useNativeGlassControl} from '../native/useNativeGlassControl';
import {
    MobileHeaderActionProvider,
    useActiveMobileHeaderAction,
    useHeaderAction,
} from '../layout/headerActionContext';
import {HeaderActionButton} from './HeaderActionButton';

vi.mock('../native/useNativeGlassControl', () => ({useNativeGlassControl: vi.fn(() => ({}))}));

const Page = ({icon}: {icon: GlassIcon}) => {
    useHeaderAction({label: 'Share', icon, onClick: () => undefined});
    return null;
};

const Header = () => {
    const action = useActiveMobileHeaderAction();
    return action ? <HeaderActionButton action={action} /> : null;
};

/** A page registering a header action and the header drawing it (the shell's path). */
const HeaderActionProviderProbe = ({icon}: {icon: GlassIcon}) => (
    <MobileHeaderActionProvider>
        <Page icon={icon} />
        <Header />
    </MobileHeaderActionProvider>
);

const symbols = () =>
    vi.mocked(useNativeGlassControl).mock.calls.map(([, options]) => options.symbol);

beforeEach(() => vi.mocked(useNativeGlassControl).mockClear());

describe('mobile header action menu', () => {
    it('opens choices beside the header action and invokes the selected item', () => {
        const scan = vi.fn();
        render(
            <HeaderActionButton
                action={{
                    label: 'New connection',
                    onClick: vi.fn(),
                    menuItems: [{id: 'scan', text: 'Scan QR', action: scan}],
                }}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: 'New connection'}));
        expect(screen.getByText('Scan QR')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Scan QR'));
        expect(scan).toHaveBeenCalledOnce();
    });
});

describe('header action symbol', () => {
    it('draws the SF Symbol of its GlassIcon, a plus without an icon', () => {
        const {rerender} = render(
            <HeaderActionButton
                action={{label: 'Settings', icon: icons.settings, onClick: vi.fn()}}
            />,
        );
        expect(symbols().at(-1)).toBe('gearshape');
        rerender(<HeaderActionButton action={{label: 'Add', onClick: vi.fn()}} />);
        expect(symbols().at(-1)).toBe('plus');
    });

    it('keeps the icon through the header action registry', () => {
        render(<HeaderActionProviderProbe icon={icons.share} />);
        expect(symbols().at(-1)).toBe('square.and.arrow.up');
    });
});
