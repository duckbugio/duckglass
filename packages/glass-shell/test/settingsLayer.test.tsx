import {fireEvent, screen, waitFor} from '@testing-library/react';
import {useNavigation} from '@duckbug/glass-ui';
import {SettingsButton} from '@duckbug/glass-ui/page';
import type {RouteObject} from 'react-router';
import {expect, it} from 'vitest';
import {glassRoute} from '../src';
import {readSettingsEntry} from '../src/router/settingsLayer';
import {routes as billingRoutes} from '../examples/billing/app';
import {renderApp} from './render';

const Gear = () => null;

function Board() {
    return (
        <div>
            <p>Board page</p>
            <SettingsButton label="Board settings" icon={Gear} href="/board/settings/columns" />
        </div>
    );
}

function BoardSettings({section}: {section: string}) {
    const navigation = useNavigation();
    return (
        <div>
            <p>Settings section {section}</p>
            <button type="button" onClick={() => navigation.navigate('/board/settings/labels')}>
                Labels
            </button>
        </div>
    );
}

const routes: RouteObject[] = [
    ...billingRoutes,
    {path: 'board', element: <Board />, handle: glassRoute({section: 'invoices'})},
    {
        path: 'board/settings/columns',
        element: <BoardSettings section="columns" />,
        handle: glassRoute({section: 'invoices'}),
    },
    {
        path: 'board/settings/labels',
        element: <BoardSettings section="labels" />,
        handle: glassRoute({section: 'invoices'}),
    },
];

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
