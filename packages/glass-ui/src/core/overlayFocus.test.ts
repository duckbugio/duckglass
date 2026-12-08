import {afterEach, expect, it, vi} from 'vitest';
import {focusFirst} from './overlayFocus';

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

it('focuses a translated sheet neutral target without scrolling or focusing its native action', () => {
    const root = document.createElement('div');
    root.tabIndex = -1;
    root.dataset.overlayInitialFocus = '';
    root.innerHTML = '<button>Close</button><input />';
    document.body.append(root);
    const focus = vi.spyOn(root, 'focus');
    focusFirst(root);
    expect(focus).toHaveBeenCalledWith({preventScroll: true});
    expect(document.activeElement).toBe(root);
});

it('keeps ordinary dialog field autofocus without scrolling its transformed ancestors', () => {
    const root = document.createElement('div');
    const input = document.createElement('input');
    root.append(input);
    document.body.append(root);
    const focus = vi.spyOn(input, 'focus');
    focusFirst(root);
    expect(focus).toHaveBeenCalledWith({preventScroll: true});
    expect(document.activeElement).toBe(input);
});
