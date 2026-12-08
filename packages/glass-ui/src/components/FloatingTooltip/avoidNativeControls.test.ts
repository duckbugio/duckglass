import {describe, expect, it} from 'vitest';
import {avoidNativeControls} from './avoidNativeControls';

const viewport = {width: 1180, height: 820};
const size = {width: 110, height: 32};
describe('native tooltip placement', () => {
    it('keeps the preferred position when native controls do not intersect', () => {
        const preferred = {left: 80, top: 120};
        expect(
            avoidNativeControls(
                preferred,
                size,
                [{left: 200, top: 32, width: 40, height: 40}],
                viewport,
            ),
        ).toEqual(preferred);
    });
    it('moves Home help away from the native collapse button without leaving the viewport', () => {
        const result = avoidNativeControls(
            {left: 8, top: 68},
            size,
            [{left: 16, top: 48, width: 40, height: 40}],
            viewport,
        );
        expect(result).toEqual({left: 8, top: 96});
    });
    it('moves group help below a full native toolbar instead of hiding its buttons', () => {
        expect(
            avoidNativeControls(
                {left: 830, top: 87},
                size,
                [{left: 200, top: 48, width: 950, height: 40}],
                viewport,
            ),
        ).toEqual({left: 830, top: 96});
    });
    it('preserves the readable fallback when the viewport contains no free placement', () => {
        const preferred = {left: 8, top: 8};
        expect(
            avoidNativeControls(preferred, size, [{left: 0, top: 0, ...viewport}], viewport),
        ).toEqual(preferred);
    });
});
