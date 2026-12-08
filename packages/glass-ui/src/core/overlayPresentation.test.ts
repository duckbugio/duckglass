import {afterEach, expect, it} from 'vitest';
import {readSheetPresentation} from './overlayPresentation';

afterEach(() => document.body.replaceChildren());

it('keeps controls of the upper sheet above a lower one', () => {
    const sheet = (top: number) => {
        const node = document.createElement('div');
        node.setAttribute('data-native-glass-sheet', '');
        node.getBoundingClientRect = () => new DOMRect(0, top, innerWidth, innerHeight - top);
        const control = document.createElement('button');
        control.getBoundingClientRect = () => new DOMRect(0, 60, innerWidth, 44);
        node.append(control);
        document.body.append(node);
        return {node, control};
    };
    const lower = sheet(24);
    const upper = sheet(48);
    const layers = [lower, upper].map(({node: current}) => ({
        ref: {current},
        nativeBackground: 'visible',
    }));
    expect(readSheetPresentation(lower.control, layers).clip).toEqual({
        x: 0,
        y: 0,
        width: innerWidth,
        height: 48,
    });
    expect(readSheetPresentation(upper.control, layers).clip).toBeUndefined();
});
