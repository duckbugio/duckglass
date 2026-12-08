import {fireEvent} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
const feedback = vi.hoisted(() => vi.fn());
vi.mock('./haptics', () => ({
    hapticImpact: feedback,
    hapticNotification: feedback,
    hapticSelection: feedback,
    isHapticsEnabled: () => true,
    prewarmHapticsModule: vi.fn(),
}));
import {installGlobalHapticsListener} from './globalListener';

it('waits for completed activation instead of a touch that can become navigation', () => {
    feedback.mockClear();
    const remove = installGlobalHapticsListener();
    const button = document.createElement('button');
    document.body.append(button);
    fireEvent.touchStart(button, {touches: [{clientX: 10, clientY: 100}]});
    fireEvent.pointerDown(button, {isPrimary: true, button: 0});
    fireEvent.touchMove(button, {touches: [{clientX: 100, clientY: 100}]});
    expect(feedback).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(feedback).toHaveBeenCalledTimes(1);
    button.dataset.haptic = 'off';
    fireEvent.click(button);
    expect(feedback).toHaveBeenCalledTimes(1);
    remove();
    button.remove();
});
