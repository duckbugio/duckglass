import {invoke, isTauri} from '@tauri-apps/api/core';
import {getCurrentWebview} from '@tauri-apps/api/webview';
import {presentationIdFor} from './presentations.js';
export {acquirePresentation, presentationFrame} from './presentations.js';
// Orders sets and movements of every surface; native applies only newer positions.
let nextSequence = 0;

let capabilitiesRequest;
export const getCapabilities = () => {
    if (!isTauri())
        return Promise.resolve({
            available: false,
            liquidGlass: false,
            engine: 'unsupported',
            platform: 'web',
        });
    if (!capabilitiesRequest) {
        capabilitiesRequest = invoke('plugin:native-glass|capabilities').finally(() => {
            capabilitiesRequest = undefined;
        });
    }
    return capabilitiesRequest;
};
// Artwork is immutable text: a string that passed once is not decoded again on every update.
const validImages = new Set();
const VALID_IMAGE_CACHE = 128;
const validPickerImage = (value) => {
    if (validImages.has(value)) return true;
    const valid = decodesAsPickerImage(value);
    if (valid) {
        if (validImages.size >= VALID_IMAGE_CACHE) validImages.clear();
        validImages.add(value);
    }
    return valid;
};
const decodesAsPickerImage = (value) => {
    if (
        typeof value !== 'string' ||
        value.length > 131072 ||
        !value.startsWith('data:image/png;base64,')
    )
        return false;
    try {
        const encoded = value.slice(22);
        const data = atob(encoded);
        if (
            btoa(data) !== encoded ||
            data.length < 33 ||
            data.slice(0, 16) !== '\x89PNG\r\n\x1a\n\0\0\0\rIHDR'
        )
            return false;
        const dimension = (offset) =>
            Array.from(data.slice(offset, offset + 4)).reduce(
                (n, byte) => n * 256 + byte.charCodeAt(0),
                0,
            );
        return (
            dimension(16) >= 1 && dimension(16) <= 256 && dimension(20) >= 1 && dimension(20) <= 256
        );
    } catch {
        return false;
    }
};
const animationKeys = new WeakMap();
const sentAnimations = new Set();
const animationEpoch = Math.random().toString(36).slice(2);
let nextAnimation = 0;
const animationAsset = (animation) => {
    let asset = animationKeys.get(animation);
    if (!asset) {
        asset = {key: `${animationEpoch}-${++nextAnimation}`, data: undefined};
        animationKeys.set(animation, asset);
    }
    return asset;
};
export const setNavigation = async (navigation) => {
    if (navigation.dimmed !== undefined && typeof navigation.dimmed !== 'boolean')
        throw new Error('Invalid native navigation dimmed state');
    if (navigation.minimized !== undefined && typeof navigation.minimized !== 'boolean')
        throw new Error('Invalid native navigation minimized state');
    if (
        navigation.trailingInset !== undefined &&
        (typeof navigation.trailingInset !== 'number' ||
            !Number.isFinite(navigation.trailingInset) ||
            navigation.trailingInset < 0)
    )
        throw new Error('Invalid native navigation trailing inset');
    for (const item of navigation.items) {
        if (
            item.indicators !== undefined &&
            (!Array.isArray(item.indicators) ||
                item.indicators.length > 2 ||
                new Set(item.indicators).size !== item.indicators.length ||
                item.indicators.some((kind) => !['attention', 'accent'].includes(kind)))
        )
            throw new Error('Invalid native control indicators');
        if (item.image != null && !validPickerImage(item.image))
            throw new Error('Invalid native control PNG image');
        if (item.imageTemplate != null && typeof item.imageTemplate !== 'boolean')
            throw new Error('Invalid native control imageTemplate');
        if (
            item.animation != null &&
            !animationKeys.get(item.animation)?.data &&
            (!Number.isFinite(item.animation.duration) ||
                item.animation.duration < 0.1 ||
                item.animation.duration > 0.6 ||
                !Array.isArray(item.animation.frames) ||
                item.animation.frames.length < 2 ||
                item.animation.frames.length > 24 ||
                item.animation.frames.some((frame) => !validPickerImage(frame)) ||
                item.animation.frames.reduce((total, frame) => total + frame.length, 0) > 262144)
        )
            throw new Error('Invalid native control animation');
        if (item.animation != null) {
            const asset = animationAsset(item.animation);
            asset.data ??= structuredClone(item.animation);
        }
        if (
            item.picker?.dismissOnAction != null &&
            typeof item.picker.dismissOnAction !== 'boolean'
        )
            throw new Error('Invalid native picker dismissOnAction');
        if (item.picker?.sheet != null && typeof item.picker.sheet !== 'boolean')
            throw new Error('Invalid native picker sheet');
        for (const option of item.picker?.items ?? []) {
            if (option.destructive != null && typeof option.destructive !== 'boolean')
                throw new Error('Invalid native picker destructive');
            if (option.imageTemplate != null && typeof option.imageTemplate !== 'boolean')
                throw new Error('Invalid native picker imageTemplate');
            if (option.separatorBefore != null && typeof option.separatorBefore !== 'boolean')
                throw new Error('Invalid native picker separatorBefore');
            if (option.image != null && !validPickerImage(option.image))
                throw new Error('Invalid native picker PNG image');
        }
    }
    const sent = [];
    const items = navigation.items.map((item) => {
        if (!item.animation) return item;
        const {key, data} = animationAsset(item.animation);
        sent.push(key);
        return {
            ...item,
            animationKey: key,
            animation: sentAnimations.has(key) ? undefined : data,
        };
    });
    const result = await invoke('plugin:native-glass|set_navigation', {
        navigation: {...navigation, items, sequence: navigation.sequence ?? ++nextSequence},
    });
    sent.forEach((key) => sentAnimations.add(key));
    return result;
};
/**
 * Move an applied surface without resending its model: no artwork, validation or native layout.
 * Native ignores a movement older than the latest set or movement it applied.
 */
export const moveNavigation = (movement) =>
    invoke('plugin:native-glass|move_navigation', {
        movement: {...movement, sequence: movement.sequence ?? ++nextSequence},
    });
/** Place the mark of a segmented surface between its segments; null returns it to the selection. */
export const positionSegments = (surfaceId, position) =>
    isTauri()
        ? invoke('plugin:native-glass|position_segments', {surfaceId, position})
        : Promise.resolve();
export const removeNavigation = (id) =>
    isTauri() ? invoke('plugin:native-glass|remove_navigation', {id}) : Promise.resolve();
export const focusElement = (id, ownerDocument = document) =>
    isTauri()
        ? invoke('plugin:native-glass|focus_element', {
              id,
              presentationId: presentationIdFor(ownerDocument),
          })
        : Promise.resolve(ownerDocument.getElementById(id)?.focus({preventScroll: true}));
export const focusNavigationItem = (surfaceId, itemId) =>
    invoke('plugin:native-glass|focus_navigation_item', {surfaceId, itemId});
export const openPicker = (surfaceId, itemId) =>
    invoke('plugin:native-glass|open_picker', {surfaceId, itemId});
/**
 * Presents a system action sheet anchored to a web control (a menu on iOS 26, a popover on iPad)
 * or, with `style: 'alert'`, a centered alert. Resolves with the chosen action's ID, or null when
 * cancelled; rejects where `getCapabilities().sheets` is not true.
 *
 * @param {import('./index').Sheet} sheet
 * @returns {Promise<string | null>}
 */
export const presentSheet = (
    {style = 'actionSheet', title, message, actions, cancelTitle, anchor, gestureId, previewRadii},
    ownerDocument = document,
) => {
    const view = ownerDocument.defaultView;
    const presentationId = presentationIdFor(ownerDocument);
    return invoke('plugin:native-glass|present_sheet', {
        sheet: {
            ...(presentationId ? {presentationId} : {}),
            style,
            title: title ?? null,
            message: message ?? null,
            actions: actions.map(
                ({
                    id,
                    title: label,
                    symbol,
                    image,
                    destructive,
                    disabled,
                    preferred,
                    subtitle,
                    group,
                }) => ({
                    id,
                    title: label,
                    ...(symbol ? {symbol} : {}),
                    ...(image ? {image} : {}),
                    ...(subtitle ? {subtitle} : {}),
                    ...(Number.isInteger(group) ? {group} : {}),
                    destructive: destructive === true,
                    disabled: disabled === true,
                    preferred: preferred === true,
                }),
            ),
            cancelTitle,
            ...(gestureId === undefined ? {} : {gestureId}),
            ...(previewRadii ? {previewRadii} : {}),
            anchor: anchor
                ? {x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height}
                : null,
            viewport: {
                x: view.visualViewport?.offsetLeft ?? 0,
                y: view.visualViewport?.offsetTop ?? 0,
                width: view.innerWidth,
                height: view.visualViewport?.height ?? view.innerHeight,
            },
        },
    }).then((actionId) => actionId ?? null);
};
/** The document's viewport in CSS pixels, as the bridge converts anchors. */
const viewportOf = (view) => ({
    x: view.visualViewport?.offsetLeft ?? 0,
    y: view.visualViewport?.offsetTop ?? 0,
    width: view.innerWidth,
    height: view.visualViewport?.height ?? view.innerHeight,
});

/**
 * Offers a link to the system share sheet, anchored to the control that asked (a popover on iPad
 * and macOS). Resolves with `'shared'` or `'cancelled'`; rejects where `getCapabilities().share`
 * is not true.
 *
 * @param {import('./index').ShareRequest} request
 * @returns {Promise<'shared' | 'cancelled'>}
 */
export const share = ({url, title, anchor}, ownerDocument = document) => {
    const presentationId = presentationIdFor(ownerDocument);
    return invoke('plugin:native-glass|share', {
        share: {
            ...(presentationId ? {presentationId} : {}),
            url,
            title: title ?? null,
            anchor: anchor
                ? {x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height}
                : null,
            viewport: viewportOf(ownerDocument.defaultView),
        },
    }).then((result) => (result === 'shared' ? 'shared' : 'cancelled'));
};

/**
 * A JPEG (base64) of what the document's own page shows now, without system bars and native
 * controls over it; rejects where `getCapabilities().capture` is not true.
 *
 * @returns {Promise<string>}
 */
export const capture = (ownerDocument = document) => {
    const presentationId = presentationIdFor(ownerDocument);
    return invoke('plugin:native-glass|capture', {
        capture: presentationId ? {presentationId} : {},
    });
};

/**
 * Shows the system date picker for a date field in the app's locale (WebKit's own picker follows
 * the device's language), anchored under the field. Resolves with `{type: 'picked', value}` (a
 * `YYYY-MM-DD` day), `{type: 'cleared'}` or `{type: 'cancelled'}`; rejects where
 * `getCapabilities().datePicker` is not true.
 *
 * @param {import('./index').DatePickRequest} request
 * @returns {Promise<import('./index').DatePickResult>}
 */
export const pickDate = ({value, locale, label, clearTitle, anchor}, ownerDocument = document) => {
    const presentationId = presentationIdFor(ownerDocument);
    return invoke('plugin:native-glass|pick_date', {
        date: {
            ...(presentationId ? {presentationId} : {}),
            value: value ?? null,
            locale,
            label: label ?? null,
            clearTitle: clearTitle ?? null,
            anchor: anchor
                ? {x: anchor.x, y: anchor.y, width: anchor.width, height: anchor.height}
                : null,
            viewport: viewportOf(ownerDocument.defaultView),
        },
    }).then((result) => {
        if (result === 'cleared') return {type: 'cleared'};
        if (typeof result === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(result))
            return {type: 'picked', value: result};
        return {type: 'cancelled'};
    });
};

// The lifted copy keeps the source's own corners, so a bubble rises without the page around it.
const previewRadiiOf = (source) => {
    const style = source?.ownerDocument.defaultView.getComputedStyle(source);
    if (!style) return undefined;
    const radii = [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
    ].map((radius) => (/^[\d.]+px/.test(radius) ? parseFloat(radius) : 0));
    return radii.some((radius) => radius > 0) ? radii : undefined;
};

let nextMenuGesture = 0;
export const prepareMenuGesture = (sheet, onChoice, ownerDocument = document, previewSource) => {
    const gestureId = ++nextMenuGesture;
    const view = ownerDocument.defaultView;
    let restoreSource;
    const onPreview = ({detail}) => {
        if (detail?.gestureId !== gestureId || !previewSource) return;
        if (detail.lifted && !restoreSource) {
            const value = previewSource.style.getPropertyValue('visibility');
            const priority = previewSource.style.getPropertyPriority('visibility');
            restoreSource = () => {
                if (value) previewSource.style.setProperty('visibility', value, priority);
                else previewSource.style.removeProperty('visibility');
                restoreSource = undefined;
            };
            previewSource.style.setProperty('visibility', 'hidden', 'important');
        } else if (!detail.lifted) restoreSource?.();
    };
    view.addEventListener('native-glass:menu-preview', onPreview);
    const presentationId = presentationIdFor(ownerDocument);
    const cleanup = () => {
        view.removeEventListener('native-glass:menu-preview', onPreview);
        restoreSource?.();
    };
    void presentSheet(
        {...sheet, style: 'menu', gestureId, previewRadii: previewRadiiOf(previewSource)},
        ownerDocument,
    )
        .then((choice) => {
            cleanup();
            onChoice(choice);
        })
        .catch(cleanup);
    return () => {
        void invoke('plugin:native-glass|cancel_menu_gesture', {
            id: gestureId,
            ...(presentationId ? {presentationId} : {}),
        }).catch(() => undefined);
    };
};
const eventHubs = new Map();
const subscribe = (name, callback) => {
    const webview = getCurrentWebview();
    const key = webview.label;
    let hub = eventHubs.get(key);
    if (!hub) {
        hub = new Map();
        eventHubs.set(key, hub);
    }
    let channel = hub.get(name);
    if (!channel) {
        channel = {callbacks: new Set()};
        hub.set(name, channel);
        channel.ready = Promise.resolve()
            .then(() =>
                webview.listen(`native-glass://${name}`, (event) => {
                    for (const listener of channel.callbacks) {
                        try {
                            listener(event.payload);
                        } catch (error) {
                            if (typeof globalThis.reportError === 'function')
                                globalThis.reportError(error);
                            else
                                queueMicrotask(() => {
                                    throw error;
                                });
                        }
                    }
                }),
            )
            .then((unlisten) => {
                channel.unlisten = unlisten;
            })
            .catch((error) => {
                channel.callbacks.clear();
                if (hub.get(name) === channel) hub.delete(name);
                if (!hub.size && eventHubs.get(key) === hub) eventHubs.delete(key);
                throw error;
            });
    }
    const listener = (event) => callback(event);
    channel.callbacks.add(listener);
    return channel.ready.then(() => () => {
        if (!channel.callbacks.delete(listener) || channel.callbacks.size) return;
        if (hub.get(name) === channel) hub.delete(name);
        if (!hub.size && eventHubs.get(key) === hub) eventHubs.delete(key);
        void Promise.resolve()
            .then(channel.unlisten)
            .catch(() => undefined);
    });
};
export const onInput = (callback) => subscribe('input', callback);
export const onHover = (callback) => subscribe('hover', callback);
export const onAction = (callback) => subscribe('action', callback);
export const onLayout = (callback) => subscribe('layout', callback);

/**
 * Native controls draw above the whole web view, so web clipping cannot reach them. An element
 * marked `data-native-clip` bounds the controls inside it as overflow clipping bounds web
 * content: their native host is masked to its border box. Unlike overflow, a control partly or
 * wholly outside the region stays mounted, so a reveal (a screen uncovered by a navigation pop)
 * only moves the mask, frame by frame.
 */
const focusEvents = new Set(['searchFocusChange', 'textFocusChange']);
/** Controls inside `data-native-keyboard-gap` ride a composer's keyboard at that distance. */
const keyboardGapOf = (anchor) => {
    const value = anchor.closest('[data-native-keyboard-gap]')?.dataset.nativeKeyboardGap;
    const gap = Number.parseFloat(value ?? '');
    return Number.isFinite(gap) && gap >= 0 ? gap : undefined;
};
const CLIP_REGION = '[data-native-clip]';
const isClipRegion = (element) => element?.nodeType === 1 && element.matches(CLIP_REGION);

/**
 * Styles and boxes of the ancestors the surfaces share, read once while one frame moves them all.
 * Nothing writes to the page during that pass, so a reading holds until it ends.
 */
let ancestorReadings;
const readAncestor = (element, view) => {
    const known = ancestorReadings?.get(element);
    if (known) return known;
    const {display, visibility, overflowX, overflowY} = view.getComputedStyle(element);
    let rect;
    const reading = {
        display,
        visibility,
        overflowX,
        overflowY,
        get rect() {
            return (rect ??= element.getBoundingClientRect());
        },
    };
    ancestorReadings?.set(element, reading);
    return reading;
};

const clips = (overflow) => ['hidden', 'auto', 'scroll', 'clip'].includes(overflow);

const clippedByAncestor = (anchor, bounds) => {
    const view = anchor.ownerDocument.defaultView;
    // The native window already clips the viewport edge; preserve partially visible controls there.
    const visible = {
        left: Math.max(0, bounds.left),
        right: Math.min(view.innerWidth, bounds.right),
        top: Math.max(0, bounds.top),
        bottom: Math.min(view.innerHeight, bounds.bottom),
    };
    if (visible.right <= visible.left || visible.bottom <= visible.top) return false;
    for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
        const style = readAncestor(parent, view);
        if (style.display === 'none' || style.visibility === 'hidden') return true;
        // A clip region masks its native controls instead of hiding them.
        if (isClipRegion(parent)) continue;
        if (
            clips(style.overflowX) &&
            (visible.left < style.rect.left - 1 || visible.right > style.rect.right + 1)
        )
            return true;
        if (
            clips(style.overflowY) &&
            (visible.top < style.rect.top - 1 || visible.bottom > style.rect.bottom + 1)
        )
            return true;
    }
    return false;
};

// Layout lands on a 1/64 px grid. Rects read through a fractional transform carry float noise
// around it (369.99997 for 370, 47.99999 for 48). Snapped back, a page moving under a control
// keeps its model and moves it natively in the same frame; noise in the model sent the whole
// surface again a frame later instead, so the glass trailed the page on those frames.
const snap = (value) => Math.round(value * 64) / 64;
const snapRect = (value) => ({
    x: snap(value.x),
    y: snap(value.y),
    width: snap(value.width),
    height: snap(value.height),
});
/** The viewport rectangle a clip region masks this anchor's native host to, if any. */
const clipOf = (anchor) => {
    const region = anchor.parentElement?.closest(CLIP_REGION);
    return region ? snapRect(region.getBoundingClientRect()) : undefined;
};

/**
 * How far the page has let its native controls go (`data-native-fade`, 0 shown to 1 gone): a
 * layer drawn over the page cannot cover them. The page calls `syncNavigationPresentation`.
 */
const fadeOf = (anchor) => {
    const fade = Number.parseFloat(anchor.closest('[data-native-fade]')?.dataset.nativeFade ?? '');
    return Number.isFinite(fade) ? Math.min(1, Math.max(0, fade)) : undefined;
};

const intersectClips = (a, b) => {
    if (!a || !b) return a ?? (b && snapRect(b));
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    return snapRect({
        x,
        y,
        width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
        height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
    });
};

const translationOf = (anchor) => {
    const translation = {x: 0, y: 0};
    const view = anchor.ownerDocument.defaultView;
    if (!view.DOMMatrixReadOnly) return translation;
    for (let element = anchor; element; element = element.parentElement) {
        const transform = view.getComputedStyle(element).transform;
        if (!transform || transform === 'none') continue;
        const matrix = new view.DOMMatrixReadOnly(transform);
        if (!matrix.is2D || matrix.a !== 1 || matrix.b !== 0 || matrix.c !== 0 || matrix.d !== 1)
            return null;
        translation.x += matrix.e;
        translation.y += matrix.f;
    }
    return translation;
};

const ARTWORK_SETTLE_MS = 120;

// Inline declarations of an ancestor that move or clip it without repainting a control's icon.
const motionProperty =
    /^(transform|translate|will-change|transition(-[a-z-]+)?|border-radius|border-(top|bottom|start|end)-(left|right|start|end)-radius)$/;
const motionProperties = new Set();
/**
 * Name custom properties a host animates inline, frame by frame (a gesture's progress).
 * A change limited to them, like a transform, only moves native surfaces: their geometry is
 * followed in the same frame and their artwork is not read again.
 */
export const declareMotionProperties = (...names) => {
    for (const name of names) motionProperties.add(name);
};
const declarationsOf = (style) => {
    const declarations = new Map();
    for (const declaration of (style ?? '').split(';')) {
        const text = declaration.trim();
        if (!text) continue;
        const colon = text.indexOf(':');
        // A fragment without a name (a split data URL) is compared as a whole and never ignored.
        if (colon < 0) declarations.set(text, '');
        else declarations.set(text.slice(0, colon).trim(), text.slice(colon + 1).trim());
    }
    return declarations;
};
// A clip region's box bounds the mask only: resizing it never repaints the controls inside.
const regionGeometry = /^(width|height|(min|max)-(width|height)|inset|top|right|bottom|left)$/;
const movesOnly = (name, region) =>
    motionProperty.test(name) ||
    motionProperties.has(name) ||
    (region && regionGeometry.test(name));
/** Whether two inline styles differ only in declarations that cannot repaint an icon. */
const sameArtworkStyle = (before, after, region = false) => {
    if ((before ?? '') === (after ?? '')) return true;
    const previous = declarationsOf(before);
    const next = declarationsOf(after);
    for (const [name, value] of next)
        if (previous.get(name) !== value && !movesOnly(name, region)) return false;
    for (const name of previous.keys())
        if (!next.has(name) && !movesOnly(name, region)) return false;
    return true;
};

// Properties whose transition can move siblings. Paint-only and compositor properties cannot.
const layoutProperty =
    /^(width|height|(min|max)-(width|height)|flex(-basis|-grow|-shrink)?|grid-template-(columns|rows)|(margin|padding|inset)(-(top|right|bottom|left|inline|block)(-(start|end))?)?|top|right|bottom|left|gap|column-gap|row-gap)$/;
const layoutTransition = (event) =>
    event.type === 'transitionrun' && layoutProperty.test(event.propertyName ?? '');

const motionEvents = [
    'transitionrun',
    'transitionend',
    'transitioncancel',
    'animationstart',
    'animationend',
    'animationcancel',
];

/** A native layout report: the bottom inset, and the tab bar's platter once it is measured. */
const layoutOf = (report) => ({
    bottomInset: report?.bottomInset ?? 0,
    ...(report?.platterHeight > 0
        ? {
              platter: {
                  height: report.platterHeight,
                  bottom: report.platterBottom ?? 0,
                  ...(report.platterWidth > 0
                      ? {left: report.platterLeft, width: report.platterWidth}
                      : {}),
              },
          }
        : {}),
});

const mountedSurfaces = new Map();
/** The app accent as a packed 24-bit sRGB colour; native falls back to its own when unset. */
let appTint;
/** The accent on dark surfaces, when the app gives one. */
let appTintDark;
let nextGeneration = 0;

// Controllers with a native update still to send: a first apply, artwork being read, a change.
const busySurfaces = new Map();
const idleWaiters = new Map();
const hasBusySurfaces = (ownerDocument) => {
    if (!ownerDocument) return busySurfaces.size > 0;
    for (const document of busySurfaces.values()) if (document === ownerDocument) return true;
    return false;
};
const markBusy = (token, ownerDocument, busy) => {
    if (busy) {
        busySurfaces.set(token, ownerDocument);
        return;
    }
    if (!busySurfaces.delete(token)) return;
    for (const scope of [ownerDocument, undefined]) {
        const waiters = idleWaiters.get(scope);
        if (!waiters || hasBusySurfaces(scope)) continue;
        idleWaiters.delete(scope);
        for (const resolve of waiters) resolve();
    }
};
/**
 * Resolves after pending native updates in the given document, or across all documents if omitted.
 * A new presentation waits for its own controls while its background can still be scrolling.
 */
export const whenNativeIdle = (ownerDocument) =>
    hasBusySurfaces(ownerDocument)
        ? new Promise((resolve) => {
              const waiters = idleWaiters.get(ownerDocument) ?? [];
              waiters.push(resolve);
              idleWaiters.set(ownerDocument, waiters);
          })
        : Promise.resolve();

const HEX = /^#[\da-f]{6}$/i;
const packHex = (color) => {
    const value = typeof color === 'string' ? color.trim() : '';
    return HEX.test(value) ? parseInt(value.slice(1), 16) : undefined;
};

/**
 * Set the app accent native controls paint prominent buttons, counters and tab selection with,
 * as a six-digit hex colour, and optionally its dark-appearance counterpart. Anything else
 * clears it. On iOS every window takes it as its tint, so system sheets, pickers, menus, alerts
 * and the caret follow the app instead of the system blue. Mounted surfaces republish with it.
 */
export const setTint = (color, dark) => {
    const next = packHex(color);
    const nextDark = next === undefined ? undefined : packHex(dark);
    if (next === appTint && nextDark === appTintDark) return;
    appTint = next;
    appTintDark = nextDark;
    if (isTauri())
        // A shell without the command (an older plugin) keeps the system tint.
        invoke('plugin:native-glass|set_tint', {light: next ?? null, dark: nextDark ?? null}).catch(
            () => undefined,
        );
    for (const entry of mountedSurfaces.values()) entry.retint?.();
};

const channel = (value, scale) => {
    const number = Number.parseFloat(value);
    if (!Number.isFinite(number)) return undefined;
    const unit = value.trim().endsWith('%') ? number / 100 : number / scale;
    return Math.round(Math.min(1, Math.max(0, unit)) * 255);
};

/**
 * A computed CSS colour as a packed 24-bit sRGB integer: `#rgb`, `#rrggbb`, `rgb()`/`rgba()`
 * (comma or space syntax) or `color(srgb …)`, which is how engines report a `color-mix()` in
 * sRGB. Alpha is ignored; anything else is undefined.
 */
export const parseSrgb = (input) => {
    const value = typeof input === 'string' ? input.trim().toLowerCase() : '';
    if (/^#[\da-f]{3}$/.test(value))
        return parseInt(
            value
                .slice(1)
                .split('')
                .map((digit) => digit + digit)
                .join(''),
            16,
        );
    if (/^#[\da-f]{6}([\da-f]{2})?$/.test(value)) return parseInt(value.slice(1, 7), 16);
    const match = /^rgba?\(([^)]*)\)$/.exec(value) ?? /^color\(\s*srgb\s+([^)]*)\)$/.exec(value);
    if (!match) return undefined;
    const scale = value.startsWith('color(') ? 1 : 255;
    const parts = match[1]
        .split('/')[0]
        .split(/[\s,]+/)
        .filter(Boolean)
        .slice(0, 3);
    if (parts.length !== 3) return undefined;
    const [r, g, b] = parts.map((part) => channel(part, scale));
    if ([r, g, b].some((part) => part === undefined)) return undefined;
    return (r << 16) | (g << 8) | b;
};

/**
 * The colour a custom property resolves to where `anchor` stands. Kit tokens are `color-mix()`
 * expressions, so the value is read back from a probe's computed `color` beside the anchor (it
 * inherits the anchor's theme and scope); a plain hex value needs no probe.
 */
const resolveTint = (anchor, token, style, getComputedStyle) => {
    const raw = style.getPropertyValue(token).trim();
    if (!raw) return undefined;
    const direct = parseSrgb(raw);
    if (direct !== undefined) return direct;
    const probe = anchor.ownerDocument.createElement('span');
    probe.style.cssText =
        'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
    probe.style.color = `var(${token})`;
    // A sibling, not a child: the anchor's own subtree is observed for content changes.
    if (anchor.parentElement) anchor.after(probe);
    else anchor.ownerDocument.body.append(probe);
    try {
        return parseSrgb(getComputedStyle(probe).color);
    } finally {
        probe.remove();
    }
};

/** Advance external clipping and dimming on the same clock as the element they follow. */
export const syncNavigationPresentation = () => {
    ancestorReadings = new Map();
    try {
        for (const entry of mountedSurfaces.values()) entry.syncPresentation?.();
    } finally {
        ancestorReadings = undefined;
    }
};

/** One serialized, coalescing controller per surface. No runtime or React dependency in its contract. */
export function mountNavigation(anchor, initialOptions) {
    const document = anchor.ownerDocument;
    const window = document.defaultView;
    const Element = window.Element;
    const ResizeObserver = window.ResizeObserver ?? globalThis.ResizeObserver;
    const MutationObserver = window.MutationObserver;
    const getComputedStyle = window.getComputedStyle.bind(window);
    // A hidden presentation must finish its native work before its own frame clock can run.
    const clock = presentationIdFor(document) ? globalThis.window : window;
    const requestAnimationFrame = clock.requestAnimationFrame.bind(clock);
    const cancelAnimationFrame = clock.cancelAnimationFrame.bind(clock);
    let options = initialOptions;
    const token = Symbol('native-navigation');
    const setBusy = (busy) => markBusy(token, document, busy);
    const entry = mountedSurfaces.get(options.id) ?? {queue: Promise.resolve(), owner: token};
    entry.owner = token;
    const generation = ++nextGeneration;
    mountedSurfaces.set(options.id, entry);
    const serialized = (operation) => {
        const result = entry.queue.then(() => (entry.owner === token ? operation() : undefined));
        entry.queue = result.catch(() => undefined);
        return result;
    };
    const surfaceId = options.id;
    let disposed = false;
    setBusy(true);
    const currentGeneration = (event) =>
        event.generation === undefined || event.generation === generation;
    let ready = false;
    let unavailable = false;
    let active = false;
    let applied = false;
    let subscriptions = [];
    const releaseSubscriptions = () => {
        for (const unlisten of subscriptions) unlisten();
        subscriptions = [];
    };
    const removeSurface = () =>
        serialized(async () => {
            entry.removing = true;
            try {
                await removeNavigation(surfaceId);
                entry.created = false;
                entry.visible = false;
                entry.model = undefined;
                entry.layout = undefined;
            } finally {
                entry.removing = false;
            }
        });
    const reportLayout = (report) => {
        const layout = layoutOf(report);
        entry.layout = {
            ...layout,
            ...(layout.bottomInset > 0 && !layout.platter && entry.layout?.platter
                ? {platter: entry.layout.platter}
                : {}),
        };
        options.onLayout?.(entry.layout);
    };
    let frame;
    let last;
    let failed;
    // Fast movements need native support and an applied model of this generation.
    let moves = entry.moves ?? false;
    let lastModel;
    let lastPosition;
    let running = false;
    let dirty = false;
    let queue = Promise.resolve();
    let cancelArtwork;
    let artworkCache = new WeakMap();
    const activeInputs = new Set();
    let artworkRevision = 0;
    // Item models and artwork (picker options, base64 images) are large and change rarely:
    // serialize them once per options object and artwork set, not on every geometry frame.
    let contentKey;
    const contentKeyOf = (snapshot, artwork) => {
        if (
            contentKey?.snapshot === snapshot &&
            contentKey.artwork.length === artwork.length &&
            artwork.every((image, index) => image === contentKey.artwork[index])
        )
            return contentKey.key;
        const key = JSON.stringify(
            snapshot.items.map((item, index) => ({...item, image: artwork[index] ?? item.image})),
            (name, value) => (name === 'animation' && value ? animationAsset(value).key : value),
        );
        contentKey = {snapshot, artwork, key};
        return key;
    };
    const controlArtwork = (control, item, snapshot) => {
        if (!control) return undefined;
        let image = artworkCache.get(control);
        if (!image) {
            image = Promise.resolve()
                .then(() => snapshot.getItemImage?.(control, item))
                .catch(() => undefined);
            artworkCache.set(control, image);
        }
        return image;
    };
    const publish = (next) => {
        if (active !== next) {
            active = next;
            options.onActiveChange?.(next);
        }
    };
    // UIKit can draw its chrome before the webview receives the IPC acknowledgement.
    // Keep measuring the DOM chrome while only the native host paints.
    const paintOwner = String(generation);
    // Every control hands over the same way: the web one hides in the frame the native one first
    // draws, not a few frames later when the acknowledgement re-renders.
    const paintAttributes = {
        tabBar: 'nativeTabPaint',
        header: 'nativeHeaderPaint',
        filterRail: 'nativeRailPaint',
        segmented: 'nativeSegmentsPaint',
    };
    const paintAttribute = paintAttributes[options.presentation] ?? 'nativeControlPaint';
    const reserveChromePaint = (reserved) => {
        if (reserved) anchor.dataset[paintAttribute] = paintOwner;
        else if (anchor.dataset[paintAttribute] === paintOwner)
            delete anchor.dataset[paintAttribute];
    };
    const rect = snapRect;
    // An inert background still paints in the DOM; its native mirror must do the same.
    const isInteractive = () =>
        options.interactive !== false && !anchor.parentElement?.closest('[inert]');
    const isHidden = () => {
        const bounds = anchor.getBoundingClientRect();
        const zoomed = window.visualViewport && Math.abs(window.visualViewport.scale - 1) > 0.01;
        return (
            options.blocked ||
            (isInteractive() &&
                options.presentation !== 'search' &&
                options.presentation !== 'textInput' &&
                options.presentation !== 'textArea' &&
                anchor.contains(document.activeElement)) ||
            zoomed ||
            !anchor.isConnected ||
            anchor.parentElement?.closest('[hidden]') ||
            clippedByAncestor(anchor, bounds) ||
            !translationOf(anchor) ||
            bounds.width < 1 ||
            bounds.height < 1
        );
    };
    // A same-slot successor inherits the already visible native host, never a duplicate web mirror.
    // Input stays gated until this generation's model has been applied.
    const inheritsHost =
        (entry.visible || entry.showingNativeChrome) && !entry.removing && !isHidden();
    if (inheritsHost) {
        reserveChromePaint(true);
        // Layout belongs to the retained UIKit host, not the React owner. Replay it before
        // measuring the successor so its first frame does not use fallback dock dimensions.
        if (entry.layout) options.onLayout?.(entry.layout);
    }
    if (inheritsHost && entry.visible) {
        publish(true);
        void serialized(async () => {
            if (!entry.model) return;
            const position = positionOf(anchor.getBoundingClientRect());
            const handoff = {
                ...entry.model,
                generation,
                presentationId: presentationIdFor(document),
                interactive: false,
                // A retained header follows the new screen while its own items register.
                ...(options.presentation === 'header'
                    ? position
                    : {
                          clip: position.clip,
                          dimProgress: position.dimProgress,
                          fade: position.fade,
                      }),
                items: entry.model.items.map((item) => {
                    if (item.search) return {...item, search: {...item.search, revision: 0}};
                    return item.textArea
                        ? {...item, textArea: {...item.textArea, revision: 0}}
                        : item;
                }),
            };
            await setNavigation(handoff);
            entry.model = handoff;
            if (options.presentation === 'header') moveNow();
        }).catch(() => publish(false));
    }
    const positionOf = (bounds, element = anchor) => {
        const translation = translationOf(element) ?? {x: 0, y: 0};
        const {clip, dimProgress} = options.getPresentation?.(element) ?? {};
        return {
            translation: {x: snap(translation.x), y: snap(translation.y)},
            frame: rect(bounds),
            clip: intersectClips(clipOf(element), clip),
            dimProgress,
            fade: fadeOf(element),
            viewport: {
                x: snap(window.visualViewport?.offsetLeft ?? 0),
                y: snap(window.visualViewport?.offsetTop ?? 0),
                width: window.innerWidth,
                height: snap(window.visualViewport?.height ?? window.innerHeight),
            },
        };
    };
    const positionKeyOf = ({frame: box, translation, viewport, clip, dimProgress, fade}) =>
        JSON.stringify([
            box.x,
            box.y,
            translation.x,
            translation.y,
            viewport.x,
            viewport.y,
            clip ? [clip.x, clip.y, clip.width, clip.height] : null,
            dimProgress,
            fade,
        ]);
    const canMove = () =>
        moves &&
        (applied || options.presentation === 'header') &&
        !disposed &&
        entry.owner === token &&
        entry.created &&
        entry.visible &&
        entry.model?.generation === generation;
    const sendMove = (position, positionKey) => {
        lastPosition = positionKey;
        if (lastModel !== undefined) last = lastModel + positionKey;
        const movement = {
            frame: position.frame,
            translation: position.translation,
            viewport: position.viewport,
            clip: position.clip,
            dimProgress: position.dimProgress,
            fade: position.fade,
        };
        // A successor's handoff re-applies the host where it is now, not where it was last set.
        if (entry.model) entry.model = {...entry.model, ...movement};
        moveNavigation({
            id: surfaceId,
            generation,
            presentationId: presentationIdFor(document),
            ...movement,
        }).catch(() => {
            // An older native bridge without movements keeps the full update path.
            moves = false;
            last = undefined;
            schedule();
        });
    };
    const retainHeaderInBackPreview = async () => {
        if (options.presentation !== 'header' || !moves || !entry.visible) return;
        const preview = Array.from(
            document.querySelectorAll('[data-back-underlay] [data-native-header-slot]'),
        ).find((element) => element !== anchor && element.dataset.nativeHeaderSlot === surfaceId);
        if (!preview) return;

        // The preview mounts before it can register its controls. Draw the outgoing header
        // in its clip until the preview takes over the existing native view.
        while (entry.owner === token && preview.isConnected) {
            const position = positionOf(preview.getBoundingClientRect(), preview);
            if (!position.clip?.width) break;
            preview.dataset.nativeHeaderPaint = paintOwner;
            const positionKey = positionKeyOf(position);
            if (positionKey !== lastPosition) sendMove(position, positionKey);
            await new Promise(requestAnimationFrame);
        }
        if (preview.dataset.nativeHeaderPaint === paintOwner)
            delete preview.dataset.nativeHeaderPaint;
    };
    /**
     * The page took this control away with its screen. The native one goes in the same frame, not
     * after the removal has waited its turn; a successor in this commit keeps it instead.
     */
    const hideWithPage = () => {
        if (!moves || !entry.model || !entry.visible || anchor.isConnected) return;
        // The header stays for the screen below, the tab bar leaves with its own animation.
        if (['header', 'tabBar'].includes(options.presentation)) return;
        const {frame: box, translation, viewport, dimProgress} = entry.model;
        moveNavigation({
            id: surfaceId,
            generation: entry.model.generation,
            presentationId: presentationIdFor(document),
            frame: box,
            translation,
            viewport,
            dimProgress,
            clip: {x: 0, y: 0, width: 0, height: 0},
        }).catch(() => undefined);
    };
    /** Movement and backdrop changes reuse the applied controls on the current frame. */
    const moveNow = () => {
        if (!canMove() || isHidden()) return false;
        const bounds = anchor.getBoundingClientRect();
        const position = positionOf(bounds);
        const model = entry.model;
        if (
            position.frame.width !== model.frame.width ||
            position.frame.height !== model.frame.height ||
            position.viewport.width !== model.viewport.width ||
            position.viewport.height !== model.viewport.height
        )
            return false;
        const positionKey = positionKeyOf(position);
        if (positionKey !== lastPosition) sendMove(position, positionKey);
        return true;
    };
    const flush = async () => {
        if (disposed || unavailable || !ready || running) return;
        running = true;
        let sent = false;
        try {
            do {
                dirty = false;
                if (disposed) return;
                const snapshot = options;
                const revision = artworkRevision;
                const intrinsic =
                    snapshot.presentation === 'header' ||
                    snapshot.presentation === 'filterRail' ||
                    snapshot.presentation === 'segmented';
                const controls = intrinsic
                    ? []
                    : [...anchor.querySelectorAll('[data-native-glass-item]')];
                if (!intrinsic && anchor.matches('[data-native-glass-item]'))
                    controls.unshift(anchor);
                const cancelled = new Promise((resolve) => {
                    cancelArtwork = () => resolve(null);
                });
                const artwork = isHidden()
                    ? []
                    : await Promise.race([
                          cancelled,
                          Promise.all(
                              snapshot.items.map((item) => {
                                  const control = controls.find(
                                      (node) => node.dataset.nativeGlassItem === item.id,
                                  );
                                  return controlArtwork(control, item, snapshot);
                              }),
                          ),
                      ]);
                cancelArtwork = undefined;
                if (disposed || entry.owner !== token) {
                    return;
                }
                if (!artwork || snapshot !== options || revision !== artworkRevision) {
                    dirty = true;
                    continue;
                }
                const bounds = anchor.getBoundingClientRect();
                const hidden = isHidden();
                const items = options.items.flatMap((item, index) => {
                    const control = controls.find(
                        (node) => node.dataset.nativeGlassItem === item.id,
                    );
                    if (intrinsic)
                        return [
                            {
                                ...item,
                                image: artwork[index] ?? item.image,
                                frame: {x: 0, y: 0, width: 0, height: 0},
                            },
                        ];
                    if (!control) return [];
                    const position = control.getBoundingClientRect();
                    const style = getComputedStyle(control);
                    return [
                        {
                            ...item,
                            image: artwork[index] ?? item.image,
                            titleAlignment:
                                item.titleAlignment ??
                                (style.textAlign === 'left' ? 'leading' : 'center'),
                            iconSize:
                                item.iconSize ??
                                (snap(
                                    control
                                        .querySelector('[data-native-icon]')
                                        ?.getBoundingClientRect().height ?? 0,
                                ) ||
                                    undefined),
                            fontSize: Number.parseFloat(style.fontSize) || 14,
                            fontWeight: Number.parseInt(style.fontWeight, 10) || 400,
                            frame: {
                                x: snap(position.x - bounds.x),
                                y: snap(position.y - bounds.y),
                                width: snap(position.width),
                                height: snap(position.height),
                            },
                        },
                    ];
                });
                const style = getComputedStyle(anchor);
                const selectedTint = options.selectedTintToken
                    ? resolveTint(anchor, options.selectedTintToken, style, getComputedStyle)
                    : undefined;
                const filterRailInset =
                    options.presentation === 'filterRail'
                        ? Number.parseFloat(style.paddingInlineStart)
                        : 0;
                const navigation = {
                    id: surfaceId,
                    generation,
                    presentationId: presentationIdFor(document),
                    edgeSwipeEpoch: anchor.closest('[data-native-edge-epoch]')?.dataset
                        .nativeEdgeEpoch,
                    // A surface the page lets the person move (the minimised call pill).
                    dragEpoch: anchor.dataset.nativeDragEpoch,
                    presentation: options.presentation ?? 'buttons',
                    header: options.header,
                    items,
                    selectedId: options.selectedId,
                    selectedTint,
                    tint: appTint,
                    compact: options.compact,
                    minimized: options.minimized,
                    trailingInset: options.trailingInset,
                    filterRailInset: filterRailInset > 0 ? filterRailInset : undefined,
                    keyboardGap: keyboardGapOf(anchor),
                    searchInHeader: anchor.hasAttribute('data-native-search-in-header'),
                    interactive: isInteractive(),
                    dimmed: options.dimmed === true,
                    visible: !hidden && (items.length > 0 || intrinsic),
                    dark: style.colorScheme.includes('dark'),
                    ...positionOf(bounds),
                };
                const modelKey =
                    contentKeyOf(options, artwork) +
                    JSON.stringify({
                        ...navigation,
                        items: items.map((item) => [
                            item.id,
                            item.titleAlignment,
                            item.iconSize,
                            item.fontSize,
                            item.fontWeight,
                            item.frame.x,
                            item.frame.y,
                            item.frame.width,
                            item.frame.height,
                        ]),
                        frame: [navigation.frame.width, navigation.frame.height],
                        translation: undefined,
                        clip: undefined,
                        dimProgress: undefined,
                        fade: undefined,
                        viewport: [navigation.viewport.width, navigation.viewport.height],
                    });
                const positionKey = positionKeyOf(navigation);
                const key = modelKey + positionKey;
                if (
                    key !== last &&
                    key !== failed &&
                    modelKey === lastModel &&
                    navigation.visible &&
                    canMove()
                ) {
                    sendMove(navigation, positionKey);
                } else if (key !== last && key !== failed) {
                    try {
                        const result = await serialized(async () => {
                            // Replacements share allocation state, so a hidden new owner still hides its predecessor.
                            if (
                                !navigation.visible &&
                                !entry.created &&
                                navigation.presentation !== 'tabBar'
                            )
                                return {bottomInset: 0};
                            sent = true;
                            entry.showingNativeChrome = navigation.visible;
                            if (entry.showingNativeChrome) reserveChromePaint(true);
                            try {
                                const result = await setNavigation(navigation);
                                entry.created = true;
                                entry.visible = navigation.visible;
                                entry.model = navigation;
                                return result;
                            } finally {
                                entry.showingNativeChrome = false;
                            }
                        });
                        last = key;
                        lastModel = modelKey;
                        lastPosition = positionKey;
                        failed = undefined;
                        if (!disposed && entry.owner === token) {
                            applied = true;
                            reportLayout(result);
                            publish(navigation.visible);
                            if (!navigation.visible) reserveChromePaint(false);
                        }
                    } catch (error) {
                        // A transient native layout failure must not disable this mounted controller.
                        // Retry changed geometry/state, but never spin on the same rejected payload.
                        failed = key;
                        last = undefined;
                        lastModel = undefined;
                        console.warn('Native glass surface update failed', error);
                        options.onLayout?.({bottomInset: 0});
                        await removeSurface().catch(() => undefined);
                        reserveChromePaint(false);
                        publish(false);
                        return;
                    }
                }
            } while (dirty && !disposed && !sent);
        } finally {
            running = false;
            // Layout acknowledgements can invalidate animated geometry again.
            // Yield to the renderer instead of feeding native updates back into this frame.
            if (dirty && !disposed) schedule();
            else setBusy(false);
        }
    };
    const schedule = () => {
        // A terminal startup result cannot become busy again through observers or updates.
        if (disposed || unavailable) return;
        dirty = true;
        setBusy(true);
        if (cancelArtwork && isHidden()) cancelArtwork();
        if (frame !== undefined) return;
        frame = requestAnimationFrame(() => {
            frame = undefined;
            if (ready && !running) queue = flush();
        });
    };
    entry.retint = () => {
        contentKey = undefined;
        schedule();
    };
    entry.syncPresentation = () => {
        if (!anchor.isConnected) return;
        // The inherited host is visible while the successor resolves its item artwork.
        if (inheritsHost && lastModel === undefined && moveNow()) return;
        if (running) {
            // The pending model owns geometry; replay the final presentation after it applies.
            schedule();
            return;
        }
        // Read geometry and clipping together on the animation clock. A route can replace
        // this owner before MutationObserver delivers its final transform change.
        if (!canMove()) return;
        if (!moveNow()) schedule();
        // The frame's own translation is applied: its record must not measure the page again.
        else onMutations(mutation.takeRecords().filter((record) => !translatesAncestor(record)));
    };
    const invalidateArtwork = () => {
        artworkRevision++;
        cancelArtwork?.();
        artworkCache = new WeakMap();
        schedule();
    };
    // Container queries and media queries can change icon paint without changing its model.
    // Continuous resizes (sidebar collapse, rotation, keyboard) still move native controls every
    // frame; icon paint is read again once the size has settled instead of on every frame.
    let artworkTimer;
    const invalidateArtworkWhenSettled = () => {
        schedule();
        clearTimeout(artworkTimer);
        artworkTimer = setTimeout(() => {
            artworkTimer = undefined;
            if (!disposed) invalidateArtwork();
        }, ARTWORK_SETTLE_MS);
    };
    const sizes = new WeakMap();
    const resize = new ResizeObserver((entries) => {
        if (!entries?.length) {
            invalidateArtworkWhenSettled();
            return;
        }
        let resized = false;
        for (const {target, contentRect} of entries) {
            const previous = sizes.get(target);
            sizes.set(target, {width: contentRect.width, height: contentRect.height});
            if (
                previous &&
                (previous.width !== contentRect.width || previous.height !== contentRect.height)
            )
                resized = true;
        }
        // The initial observation only reports geometry; the first flush reads artwork anyway.
        if (resized) invalidateArtworkWhenSettled();
        else schedule();
    });
    let motionFrame;
    const moving = new Set();
    const trackMotion = () => {
        motionFrame = undefined;
        for (const element of moving) {
            if (
                !(element.getAnimations?.() ?? []).some(
                    (animation) => animation.playState === 'running',
                )
            )
                moving.delete(element);
        }
        schedule();
        if (moving.size) motionFrame = requestAnimationFrame(trackMotion);
    };
    const track = (element) => {
        moving.add(element);
        if (motionFrame === undefined) motionFrame = requestAnimationFrame(trackMotion);
    };
    const onMotion = (event) => {
        if (!(event.target instanceof Element)) return;
        if (!event.target.contains(anchor)) {
            // A sibling's layout transition (an expanding search field, an opening rail) moves
            // this anchor without resizing it or its ancestors: follow geometry until it settles.
            if (layoutTransition(event) && !anchor.contains(event.target)) {
                schedule();
                track(event.target);
            }
            return;
        }
        if (event.propertyName === 'transform') schedule();
        else invalidateArtwork();
        track(event.target);
    };
    const onScroll = (event) => {
        const target = event.target;
        if (
            target === document ||
            target === window ||
            (target instanceof Element && (target.contains(anchor) || anchor.contains(target)))
        )
            schedule();
    };
    resize.observe(anchor);
    // An ancestor translated inline, frame by frame (a gesture or a main-thread spring), moves
    // the controls without repainting their icons: follow its geometry only. The same holds for
    // the corner radius, transition override and declared progress variables written with it.
    const translatesAncestor = (record) =>
        record.attributeName === 'style' &&
        record.target !== anchor &&
        record.target instanceof Element &&
        record.target.contains(anchor) &&
        sameArtworkStyle(
            record.oldValue,
            record.target.getAttribute('style'),
            isClipRegion(record.target),
        );
    const onMutations = (records) => {
        const painted = records.filter(
            (record) =>
                !(
                    record.target instanceof Element &&
                    record.target.closest('[data-native-artwork-animated]')
                ),
        );
        if (!painted.length) return;
        const visual = painted.filter((record) => record.attributeName !== 'inert');
        // A reveal can change paint and position together. Move the existing controls before
        // reading new artwork, including the first frame and an interrupted gesture.
        const positioned = visual.length > 0 && moveNow();
        if (!visual.every(translatesAncestor)) {
            invalidateArtwork();
            return;
        }
        // Pure translation has already checked size and visibility; it needs no model flush.
        // Inert-only changes still update input policy through the full path.
        if (!positioned || visual.length !== painted.length) schedule();
    };
    const mutation = new MutationObserver(onMutations);
    mutation.observe(anchor, {
        subtree:
            options.presentation !== 'header' &&
            options.presentation !== 'filterRail' &&
            options.presentation !== 'segmented',
        attributes: true,
        childList:
            options.presentation !== 'header' &&
            options.presentation !== 'filterRail' &&
            options.presentation !== 'segmented',
        attributeFilter: [
            'data-native-edge-epoch',
            'class',
            'style',
            'inert',
            'hidden',
            'd',
            'viewBox',
            'src',
            'fill',
            'stroke',
            'data-native-icon',
            'data-native-glass-item',
        ],
    });
    for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
        // A clip region's size moves the mask only; a mutation of its style already follows it.
        if (!isClipRegion(parent)) resize.observe(parent);
        mutation.observe(parent, {
            attributes: true,
            attributeOldValue: true,
            attributeFilter: ['data-native-edge-epoch', 'class', 'style', 'inert', 'hidden'],
        });
    }
    window.addEventListener('resize', invalidateArtworkWhenSettled);
    document.addEventListener('scroll', onScroll, true);
    document.addEventListener('focusin', schedule, true);
    document.addEventListener('focusout', schedule, true);
    for (const event of motionEvents) document.addEventListener(event, onMotion, true);
    // A surface made while its page is already gliding (a tab swiped in) missed the transition's
    // start: follow any ancestor that is moving now, or it would hold its first, mid-glide place.
    for (let parent = anchor.parentElement; parent; parent = parent.parentElement)
        if ((parent.getAnimations?.() ?? []).some((animation) => animation.playState === 'running'))
            track(parent);
    window.visualViewport?.addEventListener('resize', invalidateArtworkWhenSettled);
    window.visualViewport?.addEventListener('scroll', schedule);
    queue = getCapabilities()
        .then(async (capabilities) => {
            if (disposed) {
                setBusy(false);
                return;
            }
            if (
                !capabilities.available ||
                (options.presentation === 'header' && !capabilities.header) ||
                (options.presentation === 'filterRail' && !capabilities.filterRail) ||
                (options.presentation === 'segmented' && !capabilities.segmented) ||
                (options.presentation === 'textInput' && !capabilities.textInput) ||
                (options.presentation === 'textArea' && !capabilities.textArea) ||
                (options.presentation === 'tabBar' && capabilities.platform !== 'ios')
            ) {
                unavailable = true;
                if (inheritsHost) await removeSurface().catch(() => undefined);
                reserveChromePaint(false);
                publish(false);
                setBusy(false);
                return;
            }
            const listeners = await Promise.allSettled([
                onAction((action) => {
                    if (
                        !disposed &&
                        entry.owner === token &&
                        !options.blocked &&
                        isInteractive() &&
                        active &&
                        applied &&
                        action.surfaceId === surfaceId &&
                        currentGeneration(action) &&
                        (options.header?.titleActionId === action.itemId ||
                            options.items.some(
                                (item) => item.id === action.itemId && !item.disabled,
                            ))
                    )
                        options.onAction(action);
                }),
                onLayout((layout) => {
                    if (
                        !disposed &&
                        ready &&
                        !failed &&
                        entry.owner === token &&
                        layout.surfaceId === surfaceId &&
                        currentGeneration(layout)
                    )
                        reportLayout(layout);
                }),
                onHover((event) => {
                    if (
                        !disposed &&
                        active &&
                        applied &&
                        !options.blocked &&
                        isInteractive() &&
                        entry.owner === token &&
                        event.surfaceId === surfaceId &&
                        currentGeneration(event)
                    )
                        options.onHover?.(event.entered);
                }),
                onInput((event) => {
                    if (
                        disposed ||
                        entry.owner !== token ||
                        event.surfaceId !== surfaceId ||
                        !currentGeneration(event)
                    )
                        return;
                    const closing =
                        (event.type === 'pickerOpenChange' && !event.open) ||
                        (focusEvents.has(event.type) && !event.focused);
                    const inputKey = `${event.type}:${event.itemId}`;
                    if (
                        !options.items.some((item) => item.id === event.itemId) &&
                        !(closing && activeInputs.has(inputKey))
                    )
                        return;
                    if (!closing && (!active || !applied || options.blocked || !isInteractive()))
                        return;
                    if (closing) activeInputs.delete(inputKey);
                    else if (
                        (event.type === 'pickerOpenChange' && event.open) ||
                        (focusEvents.has(event.type) && event.focused)
                    )
                        activeInputs.add(inputKey);
                    const handlers = {
                        pickerChange: options.onPickerChange,
                        pickerQuery: options.onPickerQuery,
                        pickerOpenChange: options.onPickerOpenChange,
                        searchChange: options.onSearchChange,
                        searchFocusChange: options.onSearchFocusChange,
                        textChange: options.onTextChange,
                        textSelection: options.onTextSelection,
                        textFocusChange: options.onTextFocusChange,
                        textHeight: options.onTextHeight,
                        textPaste: options.onTextPaste,
                        textGhostPress: options.onTextGhostPress,
                    };
                    handlers[event.type]?.(event);
                }),
            ]);
            subscriptions = listeners
                .filter((result) => result.status === 'fulfilled')
                .map((result) => result.value);
            const failure = listeners.find((result) => result.status === 'rejected');
            if (disposed || failure) {
                releaseSubscriptions();
                if (failure) throw failure.reason;
                return;
            }
            moves = capabilities.moves === true;
            entry.moves = moves;
            ready = true;
            await flush();
        })
        .catch(async () => {
            unavailable = true;
            ready = false;
            if (inheritsHost) await removeSurface().catch(() => undefined);
            setBusy(false);
            reserveChromePaint(false);
            publish(false);
        });
    return {
        update(next) {
            if (next.id !== surfaceId)
                throw new Error('A mounted native surface cannot change its ID');
            // Policy and callback changes (blocked, interactive, handlers) keep the same items
            // and icons: publish them without decoding every control's artwork again.
            const repaints =
                next.items !== options.items || next.getItemImage !== options.getItemImage;
            options = next;
            contentKey = undefined;
            if (repaints) invalidateArtwork();
            else {
                cancelArtwork?.();
                schedule();
            }
        },
        async dispose() {
            if (disposed) return;
            disposed = true;
            setBusy(false);
            cancelArtwork?.();
            if (frame !== undefined) cancelAnimationFrame(frame);
            if (motionFrame !== undefined) cancelAnimationFrame(motionFrame);
            clearTimeout(artworkTimer);
            moving.clear();
            resize.disconnect();
            mutation.disconnect();
            window.removeEventListener('resize', invalidateArtworkWhenSettled);
            document.removeEventListener('scroll', onScroll, true);
            document.removeEventListener('focusin', schedule, true);
            document.removeEventListener('focusout', schedule, true);
            for (const event of motionEvents) document.removeEventListener(event, onMotion, true);
            window.visualViewport?.removeEventListener('resize', invalidateArtworkWhenSettled);
            window.visualViewport?.removeEventListener('scroll', schedule);
            publish(false);
            releaseSubscriptions();
            // A successor of the same commit takes the entry over before this runs.
            queueMicrotask(() => {
                if (entry.owner === token) hideWithPage();
            });
            await queue.catch(() => undefined);
            releaseSubscriptions();
            await retainHeaderInBackPreview();
            await removeSurface().catch(() => undefined);
            reserveChromePaint(false);
            if (entry.owner === token) mountedSurfaces.delete(surfaceId);
        },
    };
}
