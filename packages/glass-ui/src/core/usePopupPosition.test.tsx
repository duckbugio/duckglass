import {act, fireEvent, renderHook, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {usePopupOutsideClick, usePopupPosition} from './usePopupPosition';

const rect = (values: Partial<DOMRect>): DOMRect => ({
    x: 0,
    y: 0,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
    ...values,
});

describe('usePopupPosition', () => {
    it('keeps a searched popup above a keyboard that only shrinks the visual viewport', () => {
        const viewport = Object.assign(new EventTarget(), {height: 800, scale: 1});
        vi.stubGlobal('visualViewport', viewport);
        try {
            const anchor = {
                getBoundingClientRect: () =>
                    rect({left: 16, right: 116, width: 100, top: 400, bottom: 440, height: 40}),
            };
            const popup = document.createElement('div');
            Object.defineProperties(popup, {offsetWidth: {value: 232}, offsetHeight: {value: 200}});
            const popupRef = {current: popup};
            const {result, unmount} = renderHook(() =>
                usePopupPosition(true, anchor, 'bottom-start', popupRef),
            );
            expect(result.current.top).toBe(448);
            viewport.height = 471;
            act(() => viewport.dispatchEvent(new Event('resize')));
            expect(result.current.top).toBe(192);
            expect(result.current.maxHeight).toBe(455);
            unmount();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('centers tooltips and keeps them within the viewport near either edge', () => {
        let left = 100;
        const anchor = {
            getBoundingClientRect: () =>
                rect({left, right: left + 100, width: 100, top: 100, bottom: 120, height: 20}),
        } as HTMLElement;
        const popup = document.createElement('div');
        Object.defineProperties(popup, {offsetWidth: {value: 300}, offsetHeight: {value: 40}});
        const popupRef = {current: popup};
        const {result} = renderHook(() => usePopupPosition(true, anchor, 'top-center', popupRef));
        expect(result.current).toMatchObject({left: 8, top: 52});
        left = 300;
        act(() => fireEvent.resize(window));
        expect(result.current.left).toBe(200);
        left = window.innerWidth - 100;
        act(() => fireEvent.resize(window));
        expect(result.current.left).toBe(window.innerWidth - 308);
    });

    it('keeps coordinate-anchored context menus visible through resize and DOM changes', async () => {
        const anchor = {
            getBoundingClientRect: () => rect({left: 80, right: 80, top: 96, bottom: 96}),
        } as HTMLElement;
        const popup = document.createElement('div');
        const onAnchorDisconnect = vi.fn();
        const popupRef = {current: popup};
        const {result, unmount} = renderHook(() =>
            usePopupPosition(true, anchor, 'bottom-start', popupRef, onAnchorDisconnect),
        );

        expect(result.current).toMatchObject({left: 80, top: 104, visibility: 'visible'});

        await act(async () => {
            document.body.append(popup);
            fireEvent.resize(window);
            fireEvent.scroll(window);
        });

        expect(result.current).toMatchObject({left: 80, top: 104, visibility: 'visible'});
        expect(onAnchorDisconnect).not.toHaveBeenCalled();
        unmount();
        popup.remove();
    });

    it('aligns from the layout width while the popup is scale-animated', () => {
        const anchor = document.createElement('div');
        const popup = document.createElement('div');
        anchor.getBoundingClientRect = vi.fn(() =>
            rect({left: 100, right: 374, top: 100, bottom: 200, width: 274, height: 100}),
        );
        popup.getBoundingClientRect = vi.fn(() => rect({width: 268.52, height: 52.92}));
        Object.defineProperties(popup, {
            offsetWidth: {value: 274},
            offsetHeight: {value: 54},
        });
        document.body.append(anchor);
        const popupRef = {current: popup};

        const {result} = renderHook(() => usePopupPosition(true, anchor, 'bottom-end', popupRef));

        expect(result.current.left).toBe(100);
        expect(result.current.top).toBe(208);
        anchor.remove();
    });

    it('places a nested popup beside its menu item', () => {
        const anchor = document.createElement('div');
        const popup = document.createElement('div');
        anchor.getBoundingClientRect = vi.fn(() =>
            rect({left: 100, right: 280, top: 120, bottom: 156, width: 180, height: 36}),
        );
        Object.defineProperties(popup, {
            offsetWidth: {value: 200},
            offsetHeight: {value: 180},
        });
        document.body.append(anchor);
        const popupRef = {current: popup};

        const {result} = renderHook(() => usePopupPosition(true, anchor, 'right-start', popupRef));

        expect(result.current.left).toBe(288);
        expect(result.current.top).toBe(120);
        anchor.remove();
    });

    it('flips a nested popup to the left near the viewport edge', () => {
        const anchor = document.createElement('div');
        const popup = document.createElement('div');
        anchor.getBoundingClientRect = vi.fn(() =>
            rect({left: 900, right: 980, top: 120, bottom: 156, width: 80, height: 36}),
        );
        Object.defineProperties(popup, {
            offsetWidth: {value: 200},
            offsetHeight: {value: 180},
        });
        document.body.append(anchor);
        const popupRef = {current: popup};

        const {result} = renderHook(() => usePopupPosition(true, anchor, 'right-start', popupRef));

        expect(result.current.left).toBe(692);
        expect(result.current.top).toBe(120);
        anchor.remove();
    });

    it('hides and closes before a detached anchor can position at the viewport corner', async () => {
        const anchor = document.createElement('button');
        const popup = document.createElement('div');
        anchor.getBoundingClientRect = vi.fn(() =>
            rect({left: 100, right: 280, top: 120, bottom: 156, width: 180, height: 36}),
        );
        Object.defineProperties(popup, {
            offsetWidth: {value: 200},
            offsetHeight: {value: 180},
        });
        document.body.append(anchor, popup);
        const onAnchorDisconnect = vi.fn();
        const popupRef = {current: popup};

        const {result} = renderHook(() =>
            usePopupPosition(true, anchor, 'right-start', popupRef, onAnchorDisconnect),
        );
        expect(result.current.visibility).toBe('visible');

        act(() => anchor.remove());

        await waitFor(() => {
            expect(onAnchorDisconnect).toHaveBeenCalledTimes(1);
            expect(result.current.visibility).toBe('hidden');
        });
        expect(popup.style.visibility).toBe('hidden');
        popup.remove();
    });

    it('keeps related portaled popups open inside one interaction boundary', () => {
        const anchor = document.createElement('button');
        const popup = document.createElement('div');
        const relatedPopup = document.createElement('div');
        const relatedButton = document.createElement('button');
        const onClose = vi.fn();
        relatedPopup.dataset.hoverBoundaryId = 'sticker-picker';
        relatedPopup.append(relatedButton);
        document.body.append(anchor, popup, relatedPopup);

        const popupRef = {current: popup};
        const {unmount} = renderHook(() =>
            usePopupOutsideClick(true, anchor, popupRef, onClose, 'sticker-picker'),
        );

        fireEvent.pointerDown(relatedButton);
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.pointerDown(document.body);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledWith(false);

        unmount();
        anchor.remove();
        popup.remove();
        relatedPopup.remove();
    });
});
