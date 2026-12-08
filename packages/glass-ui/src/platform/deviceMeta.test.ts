import {beforeEach, describe, expect, it, vi} from 'vitest';

import {buildDeviceMeta} from './deviceMeta';

vi.mock('./isTauriShell', () => ({
    isTauriShell: vi.fn(() => false),
}));

const setUserAgent = (ua: string) => {
    Object.defineProperty(navigator, 'userAgent', {value: ua, configurable: true});
};

describe('buildDeviceMeta', () => {
    beforeEach(() => {
        setUserAgent('');
    });

    it('возвращает web-платформу с именем браузера на десктопе', () => {
        // On the web, we consider the client platform to be the web (not macos/windows):
        // sessions.platform on the backend distinguishes "application" (ios/android/desktop-mac/...)
        // The desktop Safari/Chrome is always the web.
        setUserAgent(
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        );
        const meta = buildDeviceMeta();
        expect(meta.platform).toBe('web');
        expect(meta.deviceName).toContain('Chrome');
        expect(meta.osVersion).toBeUndefined();
    });

    it('детектит iPhone из User-Agent с парсингом версии iOS', () => {
        setUserAgent(
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
        );
        const meta = buildDeviceMeta();
        expect(meta.platform).toBe('ios');
        expect(meta.osVersion).toBe('iOS 18.1');
    });

    it('детектит Android и парсит версию', () => {
        setUserAgent(
            'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
        );
        const meta = buildDeviceMeta();
        expect(meta.platform).toBe('android');
        expect(meta.osVersion).toBe('Android 14');
    });

    it('возвращает unknown-friendly fallback при отсутствии navigator', () => {
        setUserAgent('');
        const meta = buildDeviceMeta();
        // jsdom returns default UA if value='.
        expect(meta.platform).toBeDefined();
        expect(meta.deviceName).toBeTypeOf('string');
        expect(meta.deviceName.length).toBeGreaterThan(0);
    });
});
