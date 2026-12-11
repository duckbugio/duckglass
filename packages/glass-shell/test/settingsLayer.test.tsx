import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {useNavigation} from '@duckbugio/glass-ui';
import {
    LayerCloseContext,
    LayerHeaderContext,
    SettingsBackgroundContext,
    SettingsButton,
    SettingsOpenerContext,
} from '@duckbugio/glass-ui/page';
import {useContext, useEffect} from 'react';
import {useParams, useSearchParams} from 'react-router';
import {afterEach, expect, it} from 'vitest';
import {type GlassRouteObject, glassRoute, useSettingsLayerNavigation, useSheet} from '../src';
import {readSettingsEntry, withSettingsEntry} from '../src/router/settingsLayer';
import {routes as billingRoutes} from './fixtures/billing/app';
import {resetData} from './fixtures/billing/data';
import {invoiceSheet} from './fixtures/billing/sheets';
import {renderApp} from './render';

afterEach(resetData);

const Gear = () => null;

let boardMounts = 0;

function Board() {
    const open = useContext(SettingsOpenerContext);
    useEffect(() => {
        boardMounts += 1;
    }, []);
    return (
        <div>
            <p>Board page</p>
            <button type="button" onClick={() => open?.('/board/cards/7', 'Card')}>
                Card 7
            </button>
            <SettingsButton label="Board settings" icon={Gear} href="/board/settings/columns" />
            <SettingsButton
                label="Board help"
                icon={Gear}
                href="/board/help"
                mobileHeader={false}
            />
        </div>
    );
}

function BoardSettings({section}: {section: string}) {
    const navigation = useNavigation();
    const sheet = useSheet(invoiceSheet);
    return (
        <div>
            <p>Settings section {section}</p>
            <button type="button" onClick={() => navigation.navigate('/board/settings/labels')}>
                Labels
            </button>
            <button type="button" onClick={() => navigation.navigate('/invoices')}>
                Leave
            </button>
            <button type="button" onClick={() => sheet.open('1042')}>
                Open invoice
            </button>
        </div>
    );
}

const layer = glassRoute({
    section: 'invoices',
    layer: 'settings',
    title: () => 'Board settings',
    parent: () => '/board',
    sheets: [invoiceSheet],
});

function Notes() {
    const [params, setParams] = useSearchParams();
    const covered = useContext(SettingsBackgroundContext);
    const layerNavigation = useSettingsLayerNavigation();
    return (
        <div>
            <p>
                Notes tab {params.get('tab') ?? 'list'}
                {params.get('pane') ? ` pane ${params.get('pane')}` : ''}
                {covered ? ' (covered)' : ''}
            </p>
            <SettingsButton label="Notes settings" icon={Gear} href="/notes?tab=settings" />
            <button
                type="button"
                onClick={() =>
                    setParams(
                        {tab: 'settings', pane: 'advanced'},
                        layerNavigation('/notes?tab=settings&pane=advanced'),
                    )
                }
            >
                Advanced
            </button>
            <button
                type="button"
                onClick={() => setParams({tab: 'list'}, layerNavigation('/notes?tab=list'))}
            >
                Back to list
            </button>
        </div>
    );
}

/** A record shown in a detail layer: it names the layer once loaded and can close it. */
function Card() {
    const {id} = useParams();
    const setHeader = useContext(LayerHeaderContext);
    const close = useContext(LayerCloseContext);
    useEffect(() => {
        setHeader?.({title: `Card ${id}`, subtitle: 'In progress'});
        return () => setHeader?.(null);
    }, [id, setHeader]);
    return (
        <div>
            <p>Card body {id}</p>
            <button type="button" onClick={() => close?.()}>
                Archive
            </button>
        </div>
    );
}

const routes: GlassRouteObject[] = [
    ...billingRoutes,
    {
        path: 'notes',
        element: <Notes />,
        handle: glassRoute({
            section: 'invoices',
            // The layer has a title of its own; the list falls back to the section's.
            title: ({searchParams}) =>
                searchParams.get('tab') === 'settings' ? 'Notes settings' : undefined,
            // Settings are a tab of the page, shown as a layer over its list.
            layer: ({searchParams}) =>
                searchParams.get('tab') === 'settings' ? 'settings' : undefined,
            parent: ({searchParams}) =>
                searchParams.get('tab') === 'settings' ? '/notes?tab=list' : '/invoices',
        }),
    },
    {path: 'board', element: <Board />, handle: glassRoute({section: 'invoices'})},
    {path: 'board/help', element: <p>Help page</p>, handle: glassRoute({section: 'invoices'})},
    {
        path: 'board/cards/:id',
        element: <Card />,
        handle: glassRoute({section: 'invoices', layer: 'detail', parent: () => '/board'}),
    },
    {path: 'board/settings/columns', element: <BoardSettings section="columns" />, handle: layer},
    {path: 'board/settings/labels', element: <BoardSettings section="labels" />, handle: layer},
];

const stale = withSettingsEntry(null, {
    background: {pathname: '/board', search: '', hash: '', state: null},
    label: 'Stale layer',
});

it('opens settings as a layer over the page, navigates inside it by replacing, and closes back', async () => {
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByLabelText('Board settings'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/board/settings/columns'));
    expect(router.state.historyAction).toBe('PUSH');
    // The page stays mounted under the layer, the layer shows the settings route.
    expect(screen.getByText('Board page')).toBeInTheDocument();
    expect(await screen.findByText('Settings section columns')).toBeInTheDocument();
    expect(readSettingsEntry(router.state.location)).toMatchObject({
        label: 'Board settings',
        background: {pathname: '/board'},
    });

    // The kit's navigation inside the layer replaces the entry and keeps it a layer.
    fireEvent.click(screen.getByRole('button', {name: 'Labels', hidden: true}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/board/settings/labels'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(readSettingsEntry(router.state.location)?.background.pathname).toBe('/board');
    expect(await screen.findByText('Settings section labels')).toBeInTheDocument();
    expect(screen.getByText('Board page')).toBeInTheDocument();

    // One Back leaves the settings.
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/board'));
});

it('leaves the layer with a plain push for a route outside it', async () => {
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByLabelText('Board settings'));
    fireEvent.click(await screen.findByRole('button', {name: 'Leave', hidden: true}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
    expect(router.state.historyAction).toBe('PUSH');
    expect(readSettingsEntry(router.state.location)).toBeNull();
    expect(await screen.findByText('#1040 · Ada Lovelace')).toBeInTheDocument();
    expect(screen.queryByText('Board page')).toBeNull();
});

it('navigates plainly when a settings button leads to a route that is not a layer', async () => {
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByLabelText('Board help'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/board/help'));
    expect(readSettingsEntry(router.state.location)).toBeNull();
    expect(await screen.findByText('Help page')).toBeInTheDocument();
    expect(screen.queryByText('Board page')).toBeNull();
});

it('ignores a layer entry in the history state of a route that is not a layer', async () => {
    const {router} = renderApp('/board', {routes});
    await screen.findByText('Board page');
    await router.navigate('/board/help', {state: stale});
    expect(await screen.findByText('Help page')).toBeInTheDocument();
    expect(screen.queryByText('Board page')).toBeNull();
    expect(screen.queryByText('Stale layer')).toBeNull();
});

it('opens a cold link to a layer route over its parent and closes by replacing it', async () => {
    const {router} = renderApp('/board/settings/columns', {routes});
    expect(await screen.findByText('Settings section columns')).toBeInTheDocument();
    expect(await screen.findByText('Board page')).toBeInTheDocument();
    // The entry is stamped on the history entry, so a reload keeps the layer.
    await waitFor(() =>
        expect(readSettingsEntry(router.state.location)).toMatchObject({
            background: {pathname: '/board'},
            replaceOnClose: true,
        }),
    );
    fireEvent.click(screen.getByRole('button', {name: 'Close', hidden: true}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/board'));
    expect(router.state.historyAction).toBe('REPLACE');
});

it('re-stamps a layer route reached without its state while the layer is open', async () => {
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByLabelText('Board settings'));
    await screen.findByText('Settings section columns');
    // A plain link inside the layer pushes without the entry.
    await router.navigate('/board/settings/labels');
    expect(await screen.findByText('Settings section labels')).toBeInTheDocument();
    expect(screen.getByText('Board page')).toBeInTheDocument();
    await waitFor(() =>
        expect(readSettingsEntry(router.state.location)?.background.pathname).toBe('/board'),
    );
});

it('keeps the layer under a sheet opened from inside it', async () => {
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByLabelText('Board settings'));
    fireEvent.click(await screen.findByRole('button', {name: 'Open invoice', hidden: true}));
    await waitFor(() => expect(router.state.location.search).toBe('?invoice=1042'));
    expect(readSettingsEntry(router.state.location)?.background.pathname).toBe('/board');
    await waitFor(() => expect(screen.getByText('Invoice 1042')).toBeInTheDocument());
    expect(screen.getByText('Settings section columns')).toBeInTheDocument();
});

it('opens the example invoice settings as a layer over the list', async () => {
    const {router} = renderApp('/invoices', {routes});
    fireEvent.click(await screen.findByLabelText('Invoice settings'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices/settings'));
    fireEvent.click(await screen.findByText('Reminders'));
    await waitFor(() =>
        expect(router.state.location.pathname).toBe('/invoices/settings/reminders'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    expect(await screen.findByText('Remind customers of due invoices')).toBeInTheDocument();
    expect(screen.getByText('#1040 · Ada Lovelace')).toBeInTheDocument();
});

it('gives a nested step of the layer its own title and a Back within the layer', async () => {
    const {router} = renderApp('/invoices', {routes});
    fireEvent.click(await screen.findByLabelText('Invoice settings'));
    fireEvent.click(await screen.findByText('Reminders'));
    await waitFor(() =>
        expect(router.state.location.pathname).toBe('/invoices/settings/reminders'),
    );
    const dialog = await screen.findByRole('dialog', {hidden: true});
    await waitFor(() => expect(within(dialog).getByText('Reminders')).toBeInTheDocument());
    expect(within(dialog).queryByText('Invoice settings')).toBeNull();
    expect(within(dialog).getByRole('button', {name: 'Close', hidden: true})).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', {name: 'Back', hidden: true}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices/settings'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(readSettingsEntry(router.state.location)?.background.pathname).toBe('/invoices');
    await waitFor(() => expect(within(dialog).getByText('Invoice settings')).toBeInTheDocument());
    expect(within(dialog).queryByRole('button', {name: 'Back', hidden: true})).toBeNull();
    // One Back of the browser still leaves the settings.
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/invoices'));
});

it('opens a tab of a page as a layer when its route says so for that query', async () => {
    const {router} = renderApp('/notes?tab=list', {routes});
    expect(await screen.findByText('Notes tab list')).toBeInTheDocument();
    fireEvent.click(await screen.findByLabelText('Notes settings'));
    await waitFor(() => expect(router.state.location.search).toBe('?tab=settings'));
    expect(await screen.findByText('Notes tab settings')).toBeInTheDocument();
    // The list stays under the layer, and knows it is covered.
    expect(screen.getByText('Notes tab list (covered)')).toBeInTheDocument();
    expect(readSettingsEntry(router.state.location)).toMatchObject({
        background: {pathname: '/notes', search: '?tab=list'},
    });
    // The app's own React Router navigation stays in the layer with its options.
    const buttons = screen.getAllByRole('button', {name: 'Advanced', hidden: true});
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(router.state.location.search).toBe('?tab=settings&pane=advanced'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(readSettingsEntry(router.state.location)?.background.search).toBe('?tab=list');
    expect(await screen.findByText('Notes tab settings pane advanced')).toBeInTheDocument();
});

it('titles a cold tab layer by its route and the page under it by its section', async () => {
    renderApp('/notes?tab=settings', {routes});
    expect(
        await screen.findByRole('dialog', {name: 'Notes settings', hidden: true}),
    ).toBeInTheDocument();
    expect(await screen.findByText('Notes tab list (covered)')).toBeInTheDocument();
});

it('opens a cold link to a tab layer over the page its parent names', async () => {
    const {router} = renderApp('/notes?tab=settings', {routes});
    expect(await screen.findByText('Notes tab settings')).toBeInTheDocument();
    expect(await screen.findByText('Notes tab list (covered)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Close', hidden: true}));
    await waitFor(() => expect(router.state.location.search).toBe('?tab=list'));
    expect(router.state.historyAction).toBe('REPLACE');
});

it('leaves a tab layer with a plain push when its own navigation goes outside the layer', async () => {
    const {router} = renderApp('/notes?tab=list', {routes});
    fireEvent.click(await screen.findByLabelText('Notes settings'));
    expect(await screen.findByText('Notes tab settings')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', {name: 'Back to list', hidden: true});
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(router.state.location.search).toBe('?tab=list'));
    expect(router.state.historyAction).toBe('PUSH');
    expect(readSettingsEntry(router.state.location)).toBeNull();
});

it('opens a layer route of another page over that page, not over the open layer', async () => {
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByLabelText('Board settings'));
    expect(await screen.findByText('Settings section columns')).toBeInTheDocument();
    await act(() => router.navigate('/notes?tab=settings'));
    await waitFor(() =>
        expect(readSettingsEntry(router.state.location)?.background).toMatchObject({
            pathname: '/notes',
            search: '?tab=list',
        }),
    );
    expect(await screen.findByText('Notes tab list (covered)')).toBeInTheDocument();
});

it('shows a record in a detail layer over its list, which stays mounted', async () => {
    boardMounts = 0;
    const {router} = renderApp('/board', {routes});
    fireEvent.click(await screen.findByRole('button', {name: 'Card 7'}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/board/cards/7'));
    expect(await screen.findByRole('dialog', {name: 'Card 7', hidden: true})).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('Board page')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Archive', hidden: true}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/board'));
    expect(boardMounts).toBe(1);
});

it('opens a cold link to a detail record over the list its parent names', async () => {
    const {router} = renderApp('/board/cards/9', {routes});
    expect(await screen.findByText('Card body 9')).toBeInTheDocument();
    expect(await screen.findByText('Board page')).toBeInTheDocument();
    expect(readSettingsEntry(router.state.location)?.background.pathname).toBe('/board');
});
