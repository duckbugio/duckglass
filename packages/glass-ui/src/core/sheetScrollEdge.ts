import type {UIEvent} from 'react';
import {isElement} from '../lib/dom/guards';

/**
 * Marks the sheet while any of its scrollers is scrolled from the top: the header's hairline
 * shows then, or a native sheet's content fades under it, as an iOS bar's scroll edge does;
 * at rest there is none (build 1363).
 */
export function markScrolledUnderHeader(event: UIEvent<HTMLElement>) {
    const sheet = event.currentTarget.closest('.dg-drawer, .dg-dialog');
    const target = event.target;
    if (!isElement(sheet) || !isElement(target)) return;
    const scrolled = target.scrollTop > 0;
    if (scrolled) sheet.setAttribute('data-scrolled', '');
    else sheet.removeAttribute('data-scrolled');
}
