import {describe, expect, it} from 'vitest';

import {SETTINGS_NAVIGATION_HUB, isSettingsHubSection} from './settingsNavigationHub';

describe('settingsNavigationHub', () => {
    it('isSettingsHubSection is true only for hub value', () => {
        expect(isSettingsHubSection(SETTINGS_NAVIGATION_HUB)).toBe(true);
        expect(isSettingsHubSection('general')).toBe(false);
        expect(isSettingsHubSection('')).toBe(false);
    });
});
