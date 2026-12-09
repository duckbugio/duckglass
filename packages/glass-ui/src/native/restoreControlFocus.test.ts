import {beforeEach, expect, it, vi} from 'vitest';
import {focusNavigationItem} from '@duckbugio/glass-native';
import {restoreControlFocus} from './restoreControlFocus';

vi.mock('@duckbugio/glass-native', () => ({
    focusNavigationItem: vi.fn().mockResolvedValue(undefined),
}));
beforeEach(() => {
    document.body.replaceChildren();
    vi.clearAllMocks();
});

it('routes an acknowledged inert native control to its native owner', () => {
    const button = document.createElement('button');
    Object.assign(button.dataset, {
        nativeGlassActive: 'true',
        nativeGlassSurface: 'surface',
        nativeGlassItem: 'item',
    });
    button.setAttribute('inert', '');
    document.body.append(button);
    restoreControlFocus(button);
    expect(focusNavigationItem).toHaveBeenCalledExactlyOnceWith('surface', 'item');
});

it('does not restore disconnected or background native controls beneath a modal', () => {
    const parent = document.createElement('div');
    const button = document.createElement('button');
    Object.assign(button.dataset, {nativeGlassActive: 'true', nativeGlassSurface: 'surface'});
    parent.append(button);
    restoreControlFocus(button);
    parent.setAttribute('inert', '');
    document.body.append(parent);
    restoreControlFocus(button);
    expect(focusNavigationItem).not.toHaveBeenCalled();
});

it('restores an ordinary HTML control and honors its own inert state', () => {
    const button = document.createElement('button');
    document.body.append(button);
    button.setAttribute('inert', '');
    restoreControlFocus(button);
    expect(document.activeElement).toBe(document.body);
    button.removeAttribute('inert');
    restoreControlFocus(button);
    expect(document.activeElement).toBe(button);
});

it('does not focus a child-document control while its containing frame is inert', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner) throw new Error('Missing child document');
    const button = owner.createElement('button');
    owner.body.append(button);
    frame.setAttribute('inert', '');
    restoreControlFocus(button);
    expect(owner.activeElement).toBe(owner.body);
    frame.removeAttribute('inert');
    restoreControlFocus(button);
    expect(owner.activeElement).toBe(button);
});
