import {describe, expect, it} from 'vitest';

import {getInitials} from './getInitials';

describe('getInitials', () => {
    it('returns ? for empty', () => {
        expect(getInitials('')).toBe('?');
        expect(getInitials('   ')).toBe('?');
    });

    it('extracts initials from email username', () => {
        expect(getInitials('john.doe@example.com')).toBe('JD');
    });

    it('supports Cyrillic', () => {
        expect(getInitials('\u0418\u0432\u0430\u043d \u0418\u0432\u0430\u043d\u043e\u0432')).toBe(
            '\u0418\u0418',
        );
    });
});
