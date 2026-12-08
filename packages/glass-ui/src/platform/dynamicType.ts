import {isIPad} from './platform';
/** The iOS default for the Body text style, which the interface is drawn at. */
const BODY_PT = 17;
/** Bounds that keep the web layouts usable at the smallest and the accessibility text sizes. */
const MIN_SCALE = 0.85;
const MAX_SCALE = 1.4;
/** Phones scale in WebKit; iPad WebKit ignores that, so its bundle multiplies every text size. */
const TEXT_SIZE = '--dg-text-size-adjust';
const TEXT_SCALE = '--dg-text-scale';

/** The system Body size as WebKit resolves it (`-apple-system-body` follows Dynamic Type). */
const systemBodySize = (documentRef: Document) => {
    const probe = documentRef.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText =
        'font: -apple-system-body; position: absolute; visibility: hidden; -webkit-text-size-adjust: none;';
    documentRef.body.append(probe);
    const size = Number.parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    return size;
};

/** A native sheet renders in its own document. */
export const inheritTextSize = (from: Document, to: Document) => {
    for (const property of [TEXT_SIZE, TEXT_SCALE]) {
        const value = from.documentElement.style.getPropertyValue(property);
        if (value) to.documentElement.style.setProperty(property, value);
    }
};

/**
 * Scales all text with the system text size, as native apps do.
 * It reads the setting again whenever the app returns to the foreground, where a change made in
 * Settings shows up. Returns its cleanup.
 */
export const installDynamicType = (
    documentRef: Document,
    measure: (documentRef: Document) => number = systemBodySize,
    pad = isIPad(),
): (() => void) => {
    const apply = () => {
        const size = measure(documentRef);
        const scale =
            Number.isFinite(size) && size > 0
                ? Math.min(MAX_SCALE, Math.max(MIN_SCALE, size / BODY_PT))
                : 1;
        const root = documentRef.documentElement.style;
        if (pad) root.setProperty(TEXT_SCALE, String(Math.round(scale * 100) / 100));
        else root.setProperty(TEXT_SIZE, `${Math.round(scale * 100)}%`);
    };
    const onVisible = () => {
        if (documentRef.visibilityState === 'visible') apply();
    };
    apply();
    documentRef.addEventListener('visibilitychange', onVisible);
    return () => {
        documentRef.removeEventListener('visibilitychange', onVisible);
        documentRef.documentElement.style.removeProperty(TEXT_SIZE);
        documentRef.documentElement.style.removeProperty(TEXT_SCALE);
    };
};
