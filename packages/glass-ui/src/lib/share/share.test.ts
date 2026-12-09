import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const native = vi.hoisted(() => ({
    getCapabilities: vi.fn(),
    share: vi.fn(),
    tauri: false,
}));
const clipboard = vi.hoisted(() => ({copyToClipboard: vi.fn()}));
vi.mock('@duckbugio/glass-native', () => ({
    getCapabilities: native.getCapabilities,
    share: native.share,
}));
vi.mock('../../platform/isTauriShell', () => ({isTauriShell: () => native.tauri}));
vi.mock('../clipboard', () => clipboard);

const {share} = await import('./index');

beforeEach(() => {
    native.tauri = false;
    native.getCapabilities.mockResolvedValue({share: true});
    native.share.mockResolvedValue('shared');
    clipboard.copyToClipboard.mockResolvedValue(undefined);
});
afterEach(() => {
    vi.clearAllMocks();
    Reflect.deleteProperty(navigator, 'share');
});

describe('share', () => {
    it('hands the link to the system share sheet in a native shell, anchored to the control', async () => {
        native.tauri = true;
        const button = document.createElement('button');
        document.body.append(button);
        await expect(
            share({url: 'https://kvitno.ru/i/3', title: 'Invoice 3', anchor: button}),
        ).resolves.toBe('shared');
        expect(native.share).toHaveBeenCalledWith(
            expect.objectContaining({url: 'https://kvitno.ru/i/3', title: 'Invoice 3'}),
            document,
        );
        expect(clipboard.copyToClipboard).not.toHaveBeenCalled();
    });

    it('reports a dismissed sheet as cancelled', async () => {
        native.tauri = true;
        native.share.mockResolvedValue('cancelled');
        await expect(share({url: 'https://kvitno.ru/i/3'})).resolves.toBe('cancelled');
    });

    it('uses the Web Share API in a browser that has it', async () => {
        const webShare = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'share', {value: webShare, configurable: true});
        await expect(share({url: 'https://kvitno.ru/i/3', title: 'Invoice 3'})).resolves.toBe(
            'shared',
        );
        expect(webShare).toHaveBeenCalledWith({url: 'https://kvitno.ru/i/3', title: 'Invoice 3'});
        expect(native.share).not.toHaveBeenCalled();
    });

    it('treats an aborted Web Share as cancelled, not copied', async () => {
        const abort = Object.assign(new Error('aborted'), {name: 'AbortError'});
        Object.defineProperty(navigator, 'share', {
            value: vi.fn().mockRejectedValue(abort),
            configurable: true,
        });
        await expect(share({url: 'https://kvitno.ru/i/3'})).resolves.toBe('cancelled');
        expect(clipboard.copyToClipboard).not.toHaveBeenCalled();
    });

    it('copies the absolute link where nothing can share', async () => {
        await expect(share({url: '/i/3'})).resolves.toBe('copied');
        expect(clipboard.copyToClipboard).toHaveBeenCalledWith(`${location.origin}/i/3`);
    });

    it('falls back to the clipboard when the shell has no share sheet', async () => {
        native.tauri = true;
        native.getCapabilities.mockResolvedValue({share: false});
        await expect(share({url: 'https://kvitno.ru/i/3'})).resolves.toBe('copied');
        expect(native.share).not.toHaveBeenCalled();
    });
});
