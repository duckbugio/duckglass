import {act, screen, waitFor} from '@testing-library/react';
import {useSyncExternalStore} from 'react';
import {afterEach, expect, it} from 'vitest';
import {resetData} from '../examples/billing/data';
import {renderApp} from './render';

afterEach(resetData);

// The app's own start (a session restore): the splash stays until it is done.
let started = false;
const listeners = new Set<() => void>();
const useReady = () =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => started,
    );
const start = () => {
    started = true;
    listeners.forEach((listener) => listener());
};

afterEach(() => {
    started = false;
});

const dialog = () => document.querySelector('[role="dialog"]');

it('opens a cold link to a sheet only after the splash, over the page it covers', async () => {
    renderApp('/invoices?invoice=1043', {startup: {useReady}});
    // The page mounts behind the splash; the sheet, which portals out of it, waits.
    expect(await screen.findByText('#1040 · Ada Lovelace', {}, {timeout: 3000})).toBeTruthy();
    expect(dialog()).toBeNull();
    act(start);
    await waitFor(() => expect(screen.getByText('Invoice 1043')).toBeInTheDocument());
    expect(document.querySelector('.dg-startup-content--ready')).not.toBeNull();
});

it('opens a cold link to a settings layer only after the splash', async () => {
    renderApp('/invoices/settings', {startup: {useReady}});
    await screen.findByText('#1040 · Ada Lovelace', {}, {timeout: 3000});
    expect(screen.queryByText('Numbering')).toBeNull();
    act(start);
    expect(await screen.findByText('Numbering')).toBeInTheDocument();
});
