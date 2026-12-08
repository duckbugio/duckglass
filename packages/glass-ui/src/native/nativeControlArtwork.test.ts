import {afterEach, expect, it, vi} from 'vitest';
import {nativeSvgSource, readNativeControlArtwork} from './nativeControlArtwork';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
});

it('preserves SVG proportions and resolves the rendered paint', () => {
    // Like a browser, the DOM computes no style for a detached element.
    const root = document.body.appendChild(document.createElement('div'));
    root.innerHTML =
        '<svg viewBox="0 0 48 24" style="color: rgb(12, 34, 56)"><path stroke="currentColor" fill="none" d="M0 0L48 24"/></svg>';
    const svg = root.querySelector('svg');
    if (!svg) throw new Error('Missing icon fixture');
    const source = decodeURIComponent(nativeSvgSource(svg));
    expect(source).toContain('viewBox="0 0 48 24"');
    expect(source).toContain('rgb(12, 34, 56)');
    expect(source).toContain('width="24"');
});

it('prioritizes the canonical icon and reuses its pending rasterization', async () => {
    const sources: string[] = [];
    class LocalImage {
        onload?: () => void;
        set src(value: string) {
            sources.push(value);
            queueMicrotask(() => this.onload?.());
        }
    }
    vi.stubGlobal('Image', LocalImage);
    const drawImage = vi.fn();
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => ({drawImage}),
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:image/png;base64,local',
    );
    const control = document.createElement('button');
    control.innerHTML =
        '<svg><path d="M0 0"/></svg><svg data-native-icon><path d="M1 1L2 2"/></svg>';
    const item = {id: 'action', title: 'Action', symbol: 'plus'};
    try {
        const first = readNativeControlArtwork(control, item);
        expect(readNativeControlArtwork(control, item)).toBe(first);
        expect(await first).toBe('data:image/png;base64,local');
        expect(drawImage).toHaveBeenCalledOnce();
        expect(decodeURIComponent(sources[0])).toContain('M1 1L2 2');
        expect(decodeURIComponent(sources[0])).not.toContain('M0 0');
    } finally {
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
            configurable: true,
            value: original,
        });
    }
});

it('shares a raster between controls that draw the same icon on different screens', async () => {
    let decoded = 0;
    class LocalImage {
        onload?: () => void;
        set src(_value: string) {
            decoded += 1;
            queueMicrotask(() => this.onload?.());
        }
    }
    vi.stubGlobal('Image', LocalImage);
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => ({drawImage: vi.fn()}),
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:image/png;base64,back',
    );
    // The same back control, mounted again by the next pushed screen.
    const control = () => {
        const button = document.createElement('button');
        button.innerHTML = '<svg data-native-icon><path d="M3 3L4 4"/></svg>';
        return button;
    };
    const item = {id: 'back', title: 'Back', symbol: 'chevron.left'};
    try {
        expect(await readNativeControlArtwork(control(), item)).toBe('data:image/png;base64,back');
        expect(await readNativeControlArtwork(control(), item)).toBe('data:image/png;base64,back');
        expect(decoded).toBe(1);
    } finally {
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
            configurable: true,
            value: original,
        });
    }
});

it("reads an SVG from a portal document with that document's computed paint", async () => {
    const sources: string[] = [];
    class LocalImage {
        onerror?: () => void;
        set src(value: string) {
            sources.push(value);
            queueMicrotask(() => this.onerror?.());
        }
    }
    vi.stubGlobal('Image', LocalImage);
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner) throw new Error('Missing child document');
    const control = owner.createElement('button');
    control.innerHTML = '<svg style="fill: rgb(31, 43, 57)"><path d="M7 8L9 10"/></svg>';
    owner.body.append(control);
    await readNativeControlArtwork(control, {id: 'child', title: 'Child', symbol: 'plus'});
    expect(sources).toHaveLength(1);
    expect(decodeURIComponent(sources[0])).toContain('rgb(31, 43, 57)');
    expect(decodeURIComponent(sources[0])).toContain('M7 8L9 10');
});
