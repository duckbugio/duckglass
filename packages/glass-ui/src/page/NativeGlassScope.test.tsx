import {render, screen} from '@testing-library/react';
import {useContext} from 'react';
import {describe, expect, it} from 'vitest';
import {NativeGlassScopeContext} from '../native/NativeGlassScrollContent';
import {NativeGlassScope, nativeGlassScope, useNativeChromeScope} from './NativeGlassScope';

const Scope = ({name}: {name: string}) => (
    <output aria-label={name}>{useContext(NativeGlassScopeContext)}</output>
);
const Chrome = ({name}: {name: string}) => (
    <output aria-label={name}>{useNativeChromeScope()}</output>
);

describe('native screen ownership', () => {
    it('keeps long id routes within the native surface ID limit', () => {
        const route = {
            pathname:
                '/teams/12345678-1234-1234-1234-123456789abc/threads/87654321-4321-4321-4321-cba987654321',
            search: '?section=settings&entity=12345678-1234-1234-1234-123456789abc',
        };
        const scope = nativeGlassScope(route);
        expect(
            new TextEncoder().encode(`${scope}dg-header-settings-close`).length,
        ).toBeLessThanOrEqual(128);
        expect(nativeGlassScope(route)).toBe(scope);
        expect(nativeGlassScope({...route, search: ''})).not.toBe(scope);
    });

    it.each(['server', 'folder', 'document', 'entity'])(
        'separates detail selection %s from its list when the app names it',
        (key) => {
            const keys = ['tab', 'section', key];
            expect(
                nativeGlassScope({pathname: '/page', search: `?${key}=selected`}, keys),
            ).not.toBe(nativeGlassScope({pathname: '/page'}, keys));
        },
    );

    it('keeps native hosts across filter and query-order changes', () => {
        expect(nativeGlassScope({pathname: '/docs', search: '?search=one&team=a'})).toBe(
            nativeGlassScope({pathname: '/docs', search: '?team=b&search=two'}),
        );
        expect(nativeGlassScope({pathname: '/p', search: '?section=people&tab=settings'})).toBe(
            nativeGlassScope({pathname: '/p', search: '?tab=settings&section=people'}),
        );
    });

    it('gives content its screen scope and chrome the owner scope', () => {
        const {rerender} = render(
            <NativeGlassScope scope="dg:1:" chromeScope="dg:0:">
                <Scope name="content" />
                <Chrome name="chrome" />
            </NativeGlassScope>,
        );
        expect(screen.getByLabelText('content').textContent).toBe('dg:1:');
        expect(screen.getByLabelText('chrome').textContent).toBe('dg:0:');
        rerender(
            <NativeGlassScope scope="dg:2:">
                <Chrome name="chrome" />
            </NativeGlassScope>,
        );
        expect(screen.getByLabelText('chrome').textContent).toBe('dg:2:');
    });
});
