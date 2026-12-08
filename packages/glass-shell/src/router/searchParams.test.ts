import {describe, expect, it} from 'vitest';

import {buildSearchParamsHref} from './links';

describe('buildSearchParamsHref', () => {
    it('sets a parameter keeping the rest of the query', () => {
        expect(
            buildSearchParamsHref('/account', '?section=profile&foo=bar', {section: 'tokens'}),
        ).toBe('/account?section=tokens&foo=bar');
    });

    it('adds a parameter to a route without a query', () => {
        expect(buildSearchParamsHref('/admin', '', {section: 'dashboard'})).toBe(
            '/admin?section=dashboard',
        );
    });

    it('deletes a parameter on a null value', () => {
        expect(buildSearchParamsHref('/admin', '?tab=logs&section=main', {tab: null})).toBe(
            '/admin?section=main',
        );
    });

    it('drops the question mark when the query becomes empty', () => {
        expect(buildSearchParamsHref('/projects/1', '?tagFolderId=7', {tagFolderId: null})).toBe(
            '/projects/1',
        );
    });

    it('accepts URLSearchParams as the current query', () => {
        const params = new URLSearchParams({tab: 'settings'});
        expect(buildSearchParamsHref('/projects/1', params, {section: 'repo'})).toBe(
            '/projects/1?tab=settings&section=repo',
        );
    });
});
