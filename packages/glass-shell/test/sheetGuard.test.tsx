import {icons} from '@duckbugio/glass-icons';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {useState} from 'react';
import {expect, it} from 'vitest';
import {type GlassRouteObject, defineManifest, defineSheet, useSheet, useSheetGuard} from '../src';
import {renderApp} from './render';

function NoteSheet() {
    const [note, setNote] = useState('');
    useSheetGuard(note !== '');
    return (
        <input
            aria-label="Note text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
        />
    );
}

const noteSheet = defineSheet({
    param: 'note',
    load: () => Promise.resolve({default: NoteSheet}),
    title: () => 'Note',
});

function NotesPage() {
    const sheet = useSheet(noteSheet);
    return <button onClick={() => sheet.open('1')}>Open note</button>;
}

const manifest = defineManifest({
    app: {name: 'Notes'},
    groups: [{id: 'main'}],
    sections: [
        {id: 'notes', group: 'main', title: () => 'Notes', path: '/notes', icon: icons.fileText},
    ],
    home: 'notes',
});

const routes: GlassRouteObject[] = [
    {
        path: 'notes',
        element: <NotesPage />,
        handle: manifest.route({section: 'notes', sheets: [noteSheet]}),
    },
];

const closeSheet = async () =>
    fireEvent.click(await screen.findByRole('button', {name: 'Close', hidden: true}));

it('asks before a sheet with unsaved changes closes, and closes a clean one at once', async () => {
    const {router} = renderApp('/notes', {manifest, routes});
    fireEvent.click(await screen.findByText('Open note'));
    await screen.findByLabelText('Note text');

    // Clean: closes without asking.
    await closeSheet();
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.queryByText('Discard changes?')).toBeNull();

    fireEvent.click(screen.getByText('Open note'));
    fireEvent.change(await screen.findByLabelText('Note text'), {target: {value: 'Draft'}});
    await closeSheet();
    expect(await screen.findByText('Discard changes?')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?note=1');

    fireEvent.click(screen.getByRole('button', {name: 'Keep editing'}));
    await waitFor(() => expect(screen.queryByText('Discard changes?')).toBeNull());
    expect(screen.getByLabelText('Note text')).toHaveValue('Draft');

    await closeSheet();
    fireEvent.click(await screen.findByRole('button', {name: 'Discard'}));
    await waitFor(() => expect(router.state.location.search).toBe(''));
});
