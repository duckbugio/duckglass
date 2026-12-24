import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {NavigationItem} from '@duckbugio/glass-native';
import {paintNativeAvatar} from './nativeAvatarArtwork';
import {readNativeControlArtwork} from './nativeControlArtwork';

// A canvas whose photo draws land or come out blank, as a device can do with an undecoded image.
let landing: boolean[] = [];
let painted = 0;
const fakeContext = () => {
    let pixels = new Uint8ClampedArray(96 * 96 * 4).fill(7);
    return {
        scale: vi.fn(),
        beginPath: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        clip: vi.fn(),
        fillText: vi.fn(),
        drawImage: vi.fn(() => {
            if (landing.shift()) pixels = new Uint8ClampedArray(96 * 96 * 4).fill(200);
        }),
        getImageData: () => ({data: pixels}),
    };
};
const originalGetContext = HTMLCanvasElement.prototype.getContext;
const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;

class DecodedImage {
    naturalWidth = 64;
    naturalHeight = 64;
    src = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    decode() {
        return Promise.resolve();
    }
}

const avatarWith = (picture?: string) => {
    const avatar = document.createElement('span');
    avatar.dataset.uiAvatar = '';
    avatar.setAttribute('aria-label', 'Konstantin');
    avatar.style.background = 'rgb(22, 163, 74)';
    if (picture) {
        const img = document.createElement('img');
        img.src = picture;
        avatar.append(img);
    } else avatar.textContent = 'K';
    return avatar;
};

beforeEach(() => {
    landing = [];
    painted = 0;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: fakeContext,
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
        configurable: true,
        value: () => `data:image/png;base64,artwork-${++painted}`,
    });
    vi.stubGlobal('Image', DecodedImage);
});
afterEach(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: originalGetContext,
    });
    Object.defineProperty(HTMLCanvasElement.prototype, 'toDataURL', {
        configurable: true,
        value: originalToDataURL,
    });
    vi.unstubAllGlobals();
});

describe('native avatar artwork', () => {
    it('reports a photo that drew blank instead of returning the plain circle', () => {
        const photo = document.createElement('img');
        Object.defineProperty(photo, 'naturalWidth', {value: 64});
        Object.defineProperty(photo, 'naturalHeight', {value: 64});
        landing = [false];
        expect(paintNativeAvatar(avatarWith('data:image/jpeg;base64,a'), photo)).toBeUndefined();
        landing = [true];
        expect(paintNativeAvatar(avatarWith('data:image/jpeg;base64,a'), photo)).toMatch(
            /^data:image\/png/,
        );
    });

    it('retries a blank photo before the tab bar shows it', async () => {
        landing = [false, true];
        const control = document.createElement('a');
        control.append(avatarWith('data:image/jpeg;base64,retry'));
        const artwork = await readNativeControlArtwork(control, {
            id: 'profile',
            symbol: 'person.crop.circle',
        } as NavigationItem);
        expect(artwork).toMatch(/^data:image\/png/);
        expect(landing).toHaveLength(0);
    });

    it('falls back to the initials, uncached, when the photo never lands', async () => {
        landing = [false, false, false];
        const control = document.createElement('a');
        control.append(avatarWith('data:image/jpeg;base64,never'));
        const item = {id: 'profile', symbol: 'person.crop.circle'} as NavigationItem;
        expect(await readNativeControlArtwork(control, item)).toMatch(/^data:image\/png/);
        // The next read tries the photo again instead of keeping the initials.
        landing = [true];
        await readNativeControlArtwork(control, item);
        expect(landing).toHaveLength(0);
    });
});
