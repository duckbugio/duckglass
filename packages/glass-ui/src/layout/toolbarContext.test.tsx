import {createPortal} from 'react-dom';
import {MobileHeaderProviders} from './mobileHeaderProviders';
import {LayoutMediaProvider} from './layoutMediaContext';
import {useContext, useState} from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {TestRouter} from '../../test/navigation';
import {expect, it, vi} from 'vitest';
import {installSideBar} from '../platform/sideBar';
import {Toolbar} from '../page/index';
import {SearchField} from '../page/SearchField';
import {SettingsButton} from '../page/SettingsButton';
import {SettingsLayerContext, SettingsOpenerContext} from './settingsLayerContext';
import {
    HeaderToolbarAction,
    MobileSearchDockTarget,
    MobileToolbarProvider,
    MobileToolbarTarget,
    SideBarToolbarTarget,
    useMobileSearchDocked,
} from './toolbarContext';
import {
    NativeGlassHeaderSlotContext,
    NativeGlassScrollContext,
} from '../native/NativeGlassScrollContent';

function Example() {
    const [value, setValue] = useState('');
    return (
        <TestRouter>
            <LayoutMediaProvider isMobileLayout>
                <MobileToolbarProvider>
                    <header>
                        <MobileToolbarTarget />
                    </header>
                    <Toolbar>
                        <SearchField
                            aria-label="Search items"
                            value={value}
                            onValueChange={setValue}
                        />
                        <SettingsButton label="Project settings" href="/settings" />
                    </Toolbar>
                    <SettingsLayerContext.Provider value={{label: 'Settings'}}>
                        <section aria-label="Settings layer">
                            <Toolbar>
                                <SearchField
                                    aria-label="Search sources"
                                    value=""
                                    onValueChange={() => undefined}
                                />
                            </Toolbar>
                        </section>
                    </SettingsLayerContext.Provider>
                </MobileToolbarProvider>
            </LayoutMediaProvider>
        </TestRouter>
    );
}

function NativeScope({name}: {name: string}) {
    const scrolling = useContext(NativeGlassScrollContext);
    const slot = useContext(NativeGlassHeaderSlotContext);
    return <span aria-label={name} data-scrolling={scrolling} data-slot={slot} />;
}

it('retains the route-owned settings modal opener after moving its button outside that context', () => {
    const open = vi.fn();
    render(
        <TestRouter>
            <LayoutMediaProvider isMobileLayout>
                <MobileHeaderProviders>
                    <header>
                        <MobileToolbarTarget />
                    </header>
                    {createPortal(
                        <SettingsOpenerContext.Provider value={open}>
                            <Toolbar>
                                <SettingsButton
                                    href="/projects/project-1?tab=settings"
                                    label="Project settings"
                                />
                            </Toolbar>
                        </SettingsOpenerContext.Provider>,
                        document.body,
                    )}
                </MobileHeaderProviders>
            </LayoutMediaProvider>
        </TestRouter>,
    );
    fireEvent.click(
        within(screen.getByRole('banner')).getByRole('link', {name: 'Project settings'}),
    );
    expect(open).toHaveBeenCalledWith(
        '/projects/project-1?tab=settings',
        'Project settings',
        undefined,
    );
});

it('gives moving filters one scroll owner while portaled actions keep a stable native slot', () => {
    render(
        <LayoutMediaProvider isMobileLayout>
            <MobileToolbarProvider>
                <header>
                    <MobileToolbarTarget />
                </header>
                <Toolbar>
                    <NativeScope name="filter" />
                    <HeaderToolbarAction slot="search">
                        <NativeScope name="header search" />
                    </HeaderToolbarAction>
                </Toolbar>
            </MobileToolbarProvider>
        </LayoutMediaProvider>,
    );
    expect(screen.getByLabelText('filter')).toHaveAttribute('data-scrolling', 'true');
    expect(screen.getByLabelText('header search')).toHaveAttribute('data-scrolling', 'false');
    expect(screen.getByLabelText('header search')).toHaveAttribute('data-slot', 'search');
    expect(screen.getByLabelText('header search').closest('header')).not.toBeNull();
});

it('moves one live search and settings control to the mobile header while retaining input focus and local modal controls', () => {
    render(<Example />);
    const header = within(screen.getByRole('banner'));
    const search = header.getByRole('textbox', {name: 'Search items'});
    act(() => search.focus());
    fireEvent.change(search, {target: {value: 'Payments'}});
    expect(header.getByRole('textbox', {name: 'Search items'})).toBe(search);
    expect(search).toHaveFocus();
    expect(search).toHaveValue('Payments');
    expect(header.getByRole('link', {name: 'Project settings'})).toHaveAttribute(
        'href',
        '/settings',
    );
    expect(header.queryByRole('textbox', {name: 'Search sources'})).toBeNull();
    expect(
        within(screen.getByRole('region', {name: 'Settings layer'})).getByRole('textbox', {
            name: 'Search sources',
        }),
    ).toBeInTheDocument();
});

it('keeps toolbar controls in place without a mobile shell', () => {
    render(
        <Toolbar>
            <SearchField aria-label="Desktop search" value="" onValueChange={() => undefined} />
        </Toolbar>,
    );
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('textbox').closest('.dg-toolbar')).not.toBeNull();
});

it('shares header actions with route content rendered through a separate portal', () => {
    render(
        <LayoutMediaProvider isMobileLayout>
            <MobileHeaderProviders>
                <header>
                    <MobileToolbarTarget />
                </header>
                {createPortal(
                    <Toolbar>
                        <SearchField
                            aria-label="Portaled route search"
                            value=""
                            onValueChange={() => undefined}
                        />
                    </Toolbar>,
                    document.body,
                )}
            </MobileHeaderProviders>
        </LayoutMediaProvider>,
    );
    expect(
        within(screen.getByRole('banner')).getByRole('textbox', {name: 'Portaled route search'}),
    ).toBeInTheDocument();
});

function DockProbe() {
    return <output aria-label="Search docked">{String(useMobileSearchDocked())}</output>;
}

// With a tab bar, search sits beside it as the iOS 26 search tab; other actions
// stay in the header. Without a dock the search keeps its header slot.
it('docks page search beside the tab bar and keeps other actions in the header', () => {
    const view = render(
        <TestRouter>
            <LayoutMediaProvider isMobileLayout>
                <MobileToolbarProvider>
                    <header>
                        <MobileToolbarTarget />
                    </header>
                    <Toolbar>
                        <SearchField
                            aria-label="Search items"
                            value=""
                            onValueChange={() => undefined}
                        />
                        <SettingsButton label="Project settings" href="/settings" />
                    </Toolbar>
                    <nav aria-label="Dock">
                        <MobileSearchDockTarget />
                    </nav>
                    <DockProbe />
                </MobileToolbarProvider>
            </LayoutMediaProvider>
        </TestRouter>,
    );
    const dock = screen.getByRole('navigation', {name: 'Dock'});
    expect(within(dock).getByRole('textbox', {name: 'Search items'})).toBeInTheDocument();
    expect(
        within(screen.getByRole('banner')).getByRole('link', {name: 'Project settings'}),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Search docked')).toHaveTextContent('true');
    view.unmount();

    render(
        <TestRouter>
            <LayoutMediaProvider isMobileLayout>
                <MobileToolbarProvider>
                    <header>
                        <MobileToolbarTarget />
                    </header>
                    <Toolbar>
                        <SearchField
                            aria-label="Search threads"
                            value=""
                            onValueChange={() => undefined}
                        />
                    </Toolbar>
                    <DockProbe />
                </MobileToolbarProvider>
            </LayoutMediaProvider>
        </TestRouter>,
    );
    expect(
        within(screen.getByRole('banner')).getByRole('textbox', {name: 'Search threads'}),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Search docked')).toHaveTextContent('false');
});

it('keeps an iPad search in the header even when the window has a dock', () => {
    const userAgent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPad)');
    try {
        render(
            <LayoutMediaProvider isMobileLayout>
                <MobileToolbarProvider>
                    <header>
                        <MobileToolbarTarget />
                    </header>
                    <Toolbar>
                        <SearchField aria-label="Search" value="" onValueChange={() => undefined} />
                    </Toolbar>
                    <nav aria-label="Dock">
                        <MobileSearchDockTarget />
                    </nav>
                    <DockProbe />
                </MobileToolbarProvider>
            </LayoutMediaProvider>,
        );
        const field = within(screen.getByRole('banner')).getByRole('textbox', {name: 'Search'});
        expect(field.closest('label')).toHaveAttribute('data-native-search-in-header');
        expect(screen.getByLabelText('Search docked')).toHaveTextContent('false');
    } finally {
        userAgent.mockRestore();
    }
});

it('stands wide actions in the vertical system bar of an open foldable', () => {
    const inset = vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        paddingLeft: '0px',
        paddingRight: '84px',
    } as CSSStyleDeclaration);
    const uninstall = installSideBar(document);
    inset.mockRestore();
    const page = () => (
        <TestRouter>
            <LayoutMediaProvider isMobileLayout={false}>
                <MobileToolbarProvider>
                    <aside aria-label="Bar">
                        <SideBarToolbarTarget />
                    </aside>
                    <Toolbar>
                        <SettingsButton label="Project settings" href="/settings" />
                    </Toolbar>
                </MobileToolbarProvider>
            </LayoutMediaProvider>
        </TestRouter>
    );
    const first = render(page());
    expect(document.documentElement.dataset.sideBar).toBe('right');
    expect(
        within(screen.getByLabelText('Bar')).getByLabelText('Project settings'),
    ).toBeInTheDocument();
    first.unmount();
    uninstall();

    render(page());
    expect(document.documentElement.dataset.sideBar).toBeUndefined();
    expect(within(screen.getByLabelText('Bar')).queryByLabelText('Project settings')).toBeNull();
    expect(screen.getByLabelText('Project settings')).toBeInTheDocument();
});
