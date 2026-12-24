import {invoke, isTauri} from '@tauri-apps/api/core';

const presentations = new WeakMap();
const themeAttributes = new WeakMap();
let nextPresentation = 0;
// UIKit refuses a sheet while another one is leaving: a sheet opened from it shows after it.
const leaving = new Set();
const othersLeft = () =>
    Promise.race([
        Promise.allSettled(leaving),
        new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
export const presentationIdFor = (document) => presentations.get(document);

/**
 * Where the page of `document` is in the window: the originating page at the origin, a
 * presentation's page where it is (iOS); null when that is unknown.
 */
export const presentationFrame = async (document) => {
    const id = presentations.get(document);
    if (!id) return {x: 0, y: 0};
    if (!isTauri()) return null;
    try {
        return await invoke('plugin:native-glass|frame_presentation', {id});
    } catch {
        return null;
    }
};

const copyTheme = (source, target) => {
    const isTheme = (name) =>
        ['class', 'style', 'lang', 'dir'].includes(name) || name.startsWith('data-');
    const previous = themeAttributes.get(target) ?? [];
    for (const name of previous) if (!source.hasAttribute(name)) target.removeAttribute(name);
    const names = [];
    for (const {name, value} of source.attributes)
        if (isTheme(name)) {
            target.setAttribute(name, value);
            names.push(name);
        }
    themeAttributes.set(target, names);
    target.style.setProperty('background', 'transparent', 'important');
};

/** A same-origin live document above the originating webview and its native controls. */
export const acquirePresentation = async (options = {}) => {
    if (!isTauri()) throw new Error('Native presentations require a native webview');
    const id = `presentation-${Date.now().toString(36)}-${++nextPresentation}`;
    let child;
    let target;
    let observer;
    let closing;
    let shown = false;
    let showing;
    let nativeClosed = false;
    let sequence = 0;
    const source = document;
    const origin = source.defaultView;
    const pending = new Set();
    const cancelStyles = new Set();
    const close = () => {
        if (closing) return closing;
        observer?.disconnect();
        for (const cancel of cancelStyles) cancel();
        origin.removeEventListener('pagehide', onPageHide);
        child?.removeEventListener('pagehide', onPageHide);
        closing = Promise.resolve()
            .then(async () => {
                await showing?.catch(() => undefined);
                let done;
                const dismissed =
                    options.sheet && shown && !nativeClosed
                        ? new Promise((resolve) => {
                              done = (event) => {
                                  if (event.detail?.id !== id) return;
                                  resolve();
                              };
                              origin.addEventListener('native-glass:presentation-dismissed', done);
                              origin.addEventListener('native-glass:presentation-closed', done);
                          })
                        : Promise.resolve();
                try {
                    await invoke('plugin:native-glass|close_presentation', {id});
                    await dismissed;
                } finally {
                    if (done) {
                        origin.removeEventListener('native-glass:presentation-dismissed', done);
                        origin.removeEventListener('native-glass:presentation-closed', done);
                    }
                }
            })
            .finally(() => {
                origin.removeEventListener('native-glass:presentation-closed', onNativeClose);
                child?.close();
                leaving.delete(closing);
            });
        leaving.add(closing);
        return closing;
    };
    const onPageHide = () => {
        void close().catch(() => undefined);
    };
    const onNativeClose = (event) => {
        if (event.detail?.id === id) {
            nativeClosed = true;
            onPageHide();
        }
    };
    const waitForStyle = (copy) => {
        let cancel;
        const loaded = new Promise((resolve, reject) => {
            const finish = (error) => {
                clearTimeout(timer);
                copy.removeEventListener('load', onLoad);
                copy.removeEventListener('error', onError);
                cancelStyles.delete(cancel);
                if (error) reject(error);
                else resolve();
            };
            const onLoad = () => finish();
            const onError = () => finish(new Error('Native presentation stylesheet failed'));
            const timer = setTimeout(
                () => finish(new Error('Native presentation stylesheet timed out')),
                10000,
            );
            cancel = onLoad;
            cancelStyles.add(cancel);
            copy.addEventListener('load', onLoad);
            copy.addEventListener('error', onError);
        });
        pending.add(loaded);
        void loaded.catch(() => undefined);
        return cancel;
    };
    try {
        await invoke('plugin:native-glass|prepare_presentation', {
            id,
            ...(options.sheet ? {sheet: options.sheet} : {}),
        });
        child = origin.open(`about:blank#native-glass-${id}`, '_blank');
        if (!child) throw new Error('Native presentation did not open');
        target = child.document;
        // Retain the weak identity after close so late child calls cannot target the main view.
        presentations.set(target, id);
        origin.addEventListener('pagehide', onPageHide);
        origin.addEventListener('native-glass:presentation-closed', onNativeClose);
        child.addEventListener('pagehide', onPageHide);
        const base = target.createElement('base');
        base.href = source.baseURI;
        target.head.append(base);
        const copies = new Map();
        const sync = () => {
            copyTheme(source.documentElement, target.documentElement);
            copyTheme(source.body, target.body);
            const styles = new Set(
                source.head.querySelectorAll('style, link[rel~="stylesheet"], meta'),
            );
            for (const [node, {copy, cancel}] of copies) {
                if (styles.has(node)) continue;
                cancel?.();
                copy.remove();
                copies.delete(node);
            }
            let previousNode = base;
            for (const node of styles) {
                const previous = copies.get(node);
                let copy = previous?.copy;
                if (previous?.html !== node.outerHTML) {
                    copy = target.importNode(node, true);
                    const cancel = copy.matches('link[rel~="stylesheet"]')
                        ? waitForStyle(copy)
                        : undefined;
                    previous?.cancel?.();
                    previous?.copy.remove();
                    copies.set(node, {copy, cancel, html: node.outerHTML});
                }
                if (previousNode.nextSibling !== copy) previousNode.after(copy);
                previousNode = copy;
            }
        };
        let ready = false;
        observer = new origin.MutationObserver(() => {
            sync();
            if (ready) {
                void Promise.all(pending).catch(() => undefined);
                pending.clear();
            }
        });
        observer.observe(source.head, {
            subtree: true,
            childList: true,
            attributes: true,
            characterData: true,
        });
        observer.observe(source.documentElement, {attributes: true});
        observer.observe(source.body, {attributes: true});
        sync();
        while (pending.size) {
            const loading = [...pending];
            pending.clear();
            await Promise.all(loading);
        }
        if (closing) throw new Error('Native presentation closed before becoming ready');
        ready = true;
        const command = (name, options = {}) =>
            closing
                ? Promise.reject(new Error('Native presentation is closed'))
                : invoke(`plugin:native-glass|${name}`, {id, ...options}).then(() => undefined);
        return {
            id,
            document: target,
            show: () =>
                (showing = (async () => {
                    if (leaving.size) await othersLeft();
                    await command('show_presentation');
                    shown = true;
                })()),
            /** @type {import('./index').Presentation['update']} */
            update: ({
                frame,
                radius,
                dark,
                material = false,
                visible = false,
                regions = [],
                backdropOpacity = 0,
                sheet,
                contentHeight,
            }) =>
                command('update_presentation', {
                    sequence: ++sequence,
                    frame,
                    radius,
                    dark,
                    material,
                    backdropOpacity,
                    sheet,
                    contentHeight,
                    visible,
                    regions,
                    viewport: {
                        x: child.visualViewport?.offsetLeft ?? 0,
                        y: child.visualViewport?.offsetTop ?? 0,
                        width: child.innerWidth,
                        height: child.visualViewport?.height ?? child.innerHeight,
                    },
                }),
            close,
        };
    } catch (error) {
        await close().catch(() => undefined);
        throw error;
    }
};
