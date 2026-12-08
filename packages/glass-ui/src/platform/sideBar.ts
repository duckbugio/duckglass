import {useSyncExternalStore} from 'react';

export type SideBarEdge = 'left' | 'right' | null;

// A phone's side inset without rotation is the vertical system bar of a foldable.
const BAR_MIN_WIDTH_PX = 50;
let edge: SideBarEdge = null;
const listeners = new Set<() => void>();

function followSideBar(owner: Document, onChange: (edge: SideBarEdge) => void) {
    const view = owner.defaultView ?? window;
    const probe = owner.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText =
        'position:fixed;visibility:hidden;pointer-events:none;box-sizing:content-box;width:0;height:0;' +
        'padding:0 env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)';
    owner.body.append(probe);
    let current: SideBarEdge = null;
    const read = () => {
        const style = view.getComputedStyle(probe);
        const left = Number.parseFloat(style.paddingLeft) || 0;
        const right = Number.parseFloat(style.paddingRight) || 0;
        let next: SideBarEdge = null;
        if (right >= BAR_MIN_WIDTH_PX) next = 'right';
        else if (left >= BAR_MIN_WIDTH_PX) next = 'left';
        if (next === current) return;
        current = next;
        onChange(next);
    };
    const observer = new ResizeObserver(read);
    observer.observe(probe, {box: 'border-box'});
    view.addEventListener('resize', read);
    read();
    return () => {
        observer.disconnect();
        view.removeEventListener('resize', read);
        probe.remove();
    };
}

/** Follow the vertical system bar of a foldable iPhone, which arrives as a side safe area. */
export function installSideBar(owner: Document): () => void {
    const root = owner.documentElement;
    const stop = followSideBar(owner, (next) => {
        edge = next;
        if (edge) root.dataset.sideBar = edge;
        else delete root.dataset.sideBar;
        listeners.forEach((listener) => listener());
    });
    return () => {
        stop();
        edge = null;
        delete root.dataset.sideBar;
    };
}

/** A sheet may stand clear of the bar beside its page, so it follows its own insets. */
export function followSheetSideBar(owner: Document) {
    const root = owner.documentElement;
    return followSideBar(owner, (next) => {
        if (next) root.dataset.sheetSideBar = next;
        else delete root.dataset.sheetSideBar;
    });
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const useSideBar = () =>
    useSyncExternalStore(
        subscribe,
        () => edge,
        () => null,
    );
