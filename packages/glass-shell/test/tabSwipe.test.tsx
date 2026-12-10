import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {afterEach, expect, it} from 'vitest';
import {manifest as billing} from './fixtures/billing/app';
import {resetData} from './fixtures/billing/data';
import {renderApp} from './render';

afterEach(resetData);

/** The swipe is the app's choice: these tests turn it on. */
const swiping = {...billing, tabSwipe: true};

const swipe = async (target: Element, from: number, to: number) => {
    await act(async () => {
        fireEvent.touchStart(target, {touches: [{clientX: from, clientY: 400}], timeStamp: 0});
        for (let step = 1; step <= 6; step += 1) {
            const x = from + ((to - from) * step) / 6;
            fireEvent.touchMove(target, {touches: [{clientX: x, clientY: 400}]});
        }
        fireEvent.touchEnd(target, {changedTouches: [{clientX: to, clientY: 400}]});
    });
};

const docked = () =>
    [...document.querySelectorAll<HTMLAnchorElement>('.dg-bottom-navigation a[href]')].map(
        (link) => new URL(link.href).pathname,
    );

it('leaves the tabs to taps unless the app turns the swipe on', async () => {
    const {router} = renderApp('/invoices', {phone: true});
    const row = await screen.findByText('#1040 · Ada Lovelace');
    await swipe(row, 300, 80);
    expect(router.state.location.pathname).toBe('/invoices');
});

it('moves to the next tab on a swipe across a root screen, and back on the opposite one', async () => {
    const {router} = renderApp('/invoices', {phone: true, manifest: swiping});
    const row = await screen.findByText('#1040 · Ada Lovelace');
    const tabs = docked();
    expect(tabs.length).toBeGreaterThan(1);
    const start = router.state.location.pathname;
    const next = tabs[tabs.indexOf(start) + 1];
    expect(next).toBeDefined();
    await swipe(row, 300, 80);
    await waitFor(() => expect(router.state.location.pathname).toBe(next));
    await swipe(document.querySelector('.dg-app-shell__content') as Element, 80, 300);
    await waitFor(() => expect(router.state.location.pathname).toBe(start));
});

it('keeps the screen on a short drag, and leaves the leading edge to Back', async () => {
    const {router} = renderApp('/invoices', {phone: true, manifest: swiping});
    const row = await screen.findByText('#1040 · Ada Lovelace');
    await swipe(row, 300, 280);
    await swipe(row, 10, 300);
    expect(router.state.location.pathname).toBe('/invoices');
});
