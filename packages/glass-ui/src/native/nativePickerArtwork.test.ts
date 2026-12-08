import {afterEach, expect, it, vi} from 'vitest';
import {nativePickerArtworkIsTemplate, readNativePickerArtwork} from './nativePickerArtwork';

afterEach(() => document.body.replaceChildren());

// Like a browser, the DOM computes no style for a detached element.
const attachedLabel = () => document.body.appendChild(document.createElement('label'));

it('preserves a rendered status dot as local native artwork', () => {
    const fill = vi.fn();
    const context = {scale: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill, fillStyle: ''};
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => context,
    });
    const data = vi
        .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
        .mockReturnValue('data:image/png;base64,dot');
    const label = attachedLabel();
    label.innerHTML =
        '<span data-ui-color style="background-color: rgb(34, 197, 94)"></span><span>CI passed</span>';
    try {
        expect(readNativePickerArtwork(label, vi.fn())).toBe('data:image/png;base64,dot');
        expect(fill).toHaveBeenCalledOnce();
        expect(context.fillStyle).toBe('rgb(34, 197, 94)');
    } finally {
        getContext.mockRestore();
        data.mockRestore();
    }
});

it('uses currentColor when a status dot is painted by its pseudo element', () => {
    const context = {
        scale: vi.fn(),
        beginPath: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        fillStyle: '',
    };
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: () => context,
    });
    const data = vi
        .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
        .mockReturnValue('data:image/png;base64,status');
    const label = attachedLabel();
    label.innerHTML =
        '<span data-ui-color style="color: rgb(34, 197, 94); background: transparent"></span><span>CI passed</span>';
    try {
        expect(readNativePickerArtwork(label, vi.fn())).toBe('data:image/png;base64,status');
        expect(context.fillStyle).toBe('rgb(34, 197, 94)');
    } finally {
        getContext.mockRestore();
        data.mockRestore();
    }
});

it('tints monochrome glyphs and CSS masks while preserving media and colored artwork', () => {
    const label = document.createElement('label');
    document.body.append(label);
    for (const markup of [
        '<svg fill="none" stroke="currentColor"><path d="M0 0h4"/></svg>',
        '<span class="lazy-lottie-icon__poster" data-native-icon></span>',
    ]) {
        label.innerHTML = markup;
        expect(nativePickerArtworkIsTemplate(label), markup).toBe(true);
    }
    for (const markup of [
        '<span data-ui-avatar><svg fill="currentColor"></svg></span>',
        '<span data-ui-color style="color:red"></span>',
        '<img src="avatar.png">',
        '<svg fill="currentColor"><path fill="red"/></svg>',
        '<svg fill="currentColor"><path style="fill: red"/></svg>',
        '<svg fill="currentColor"><linearGradient/></svg>',
    ]) {
        label.innerHTML = markup;
        expect(nativePickerArtworkIsTemplate(label)).toBe(false);
    }
    label.remove();
});
