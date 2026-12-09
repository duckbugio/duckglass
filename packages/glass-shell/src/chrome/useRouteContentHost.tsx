import {type RefCallback, useCallback, useRef, useState} from 'react';
import {isHTMLElement, isHTMLTag} from '@duckbugio/glass-ui';

// A native sheet is another document: node guards, never `instanceof` (A-110).
const isTextField = (element: Element): element is HTMLInputElement | HTMLTextAreaElement =>
    isHTMLTag(element, 'input') || isHTMLTag(element, 'textarea');

type FocusSnapshot = {element: HTMLElement; start: number | null; end: number | null};
const captureFocus = (host: HTMLElement): FocusSnapshot | null => {
    const element = document.activeElement;
    if (!isHTMLElement(element) || !host.contains(element)) return null;
    const field = isTextField(element);
    return {
        element,
        start: field ? element.selectionStart : null,
        end: field ? element.selectionEnd : null,
    };
};
const restoreFocus = (snapshot: FocusSnapshot | null) => {
    if (!snapshot?.element.isConnected || snapshot.element.closest('[inert]')) return;
    snapshot.element.focus({preventScroll: true});
    if (snapshot.start !== null && snapshot.end !== null && isTextField(snapshot.element))
        snapshot.element.setSelectionRange(snapshot.start, snapshot.end);
};

/** Keep one route tree while existing desktop/mobile chrome changes its DOM parent. */
export function useRouteContentHost() {
    const [host] = useState(() => {
        const element = document.createElement('div');
        element.style.display = 'contents';
        return element;
    });
    const focus = useRef<FocusSnapshot | null>(null);
    const mount = useCallback<RefCallback<HTMLDivElement>>(
        (slot) => {
            if (!slot) {
                focus.current = captureFocus(host);
                return;
            }
            slot.appendChild(host);
            restoreFocus(focus.current);
            focus.current = null;
        },
        [host],
    );
    return {host, slot: <div ref={mount} style={{display: 'contents'}} />};
}
