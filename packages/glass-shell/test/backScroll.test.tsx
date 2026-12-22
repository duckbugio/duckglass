import {fireEvent, screen, waitFor} from '@testing-library/react';
import {act} from 'react';
import {afterEach, describe, expect, it} from 'vitest';
import {isScreenBehind, scrollBehind} from '../src';
import {renderApp} from './render';

afterEach(() => window.localStorage.clear());

const back = async () => fireEvent.click(await screen.findByLabelText('Back'));

describe('Back on a phone', () => {
    it('steps back to the parent it came from and brings it back where it was left', async () => {
        const {container, router} = renderApp('/settings', {phone: true});
        const content = await waitFor(() => {
            const element = container.querySelector('.dg-app-shell__content');
            expect(element).not.toBeNull();
            return element as HTMLElement;
        });
        content.scrollTop = 240;
        fireEvent.scroll(content);
        await act(() => router.navigate('/settings/notifications'));
        expect(isScreenBehind('/settings')).toBe(true);
        expect(scrollBehind('/settings')).toEqual({main: 240, viewport: 0});
        await back();
        await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
        expect(router.state.historyAction).toBe('POP');
    });

    it('opens the parent of a page reached from outside', async () => {
        const {router} = renderApp('/settings/notifications', {phone: true});
        await screen.findByLabelText('Back');
        expect(isScreenBehind('/settings')).toBe(false);
        await back();
        await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
        expect(router.state.historyAction).toBe('PUSH');
    });
});
