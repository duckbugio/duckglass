import {
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
    type RefObject,
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import {useOptionalLayoutMedia} from '../layout/layoutMediaContext';

import {NativeGlassScrollContent} from '../native/NativeGlassScrollContent';
import {type RefreshList, usePullToRefresh} from '../components/PullToRefresh';
import {useScrollAreaUnderHeader} from '../components/SheetSection/useSheetUnderHeader';
import {useHeaderExtent} from './useHeaderExtent';
import './PageFrame.scss';

export type ScrollAreaProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
    children: ReactNode;
    viewportClassName?: string;
    overlayHeader?: HTMLElement | null;
    onRefresh?: RefreshList;
    /** The scrolled element, for a caller that scrolls it itself (a log that follows its tail). */
    viewportRef?: RefObject<HTMLDivElement | null>;
};

const EDGE_EPSILON = 1;

function useScrollEdges(mobile: boolean, external?: RefObject<HTMLDivElement | null>) {
    const ownRef = useRef<HTMLDivElement>(null);
    const viewportRef = external ?? ownRef;
    const contentRef = useRef<HTMLDivElement>(null);
    const frameRef = useRef<number | null>(null);
    const [edges, setEdges] = useState({top: false, bottom: false});
    const updateEdges = useCallback(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;
        const next = {
            top: viewport.scrollTop > EDGE_EPSILON,
            bottom:
                viewport.scrollTop + viewport.clientHeight < viewport.scrollHeight - EDGE_EPSILON,
        };
        setEdges((current) =>
            current.top === next.top && current.bottom === next.bottom ? current : next,
        );
    }, []);

    const scheduleUpdate = useCallback(() => {
        if (frameRef.current !== null) return;
        frameRef.current = requestAnimationFrame(() => {
            frameRef.current = null;
            updateEdges();
        });
    }, [updateEdges]);

    useLayoutEffect(() => {
        const viewport = viewportRef.current;
        const content = contentRef.current;
        if (!viewport || !content) return undefined;
        if (mobile && viewport.closest('.dg-app-shell--mobile')) return undefined;
        const resizeObserver = new ResizeObserver(scheduleUpdate);
        const mutationObserver = new MutationObserver(scheduleUpdate);
        resizeObserver.observe(viewport);
        resizeObserver.observe(content);
        mutationObserver.observe(content, {childList: true, subtree: true});
        viewport.addEventListener('scroll', scheduleUpdate, {passive: true});
        updateEdges();
        return () => {
            if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
            viewport.removeEventListener('scroll', scheduleUpdate);
            mutationObserver.disconnect();
            resizeObserver.disconnect();
        };
    }, [mobile, scheduleUpdate, updateEdges]);

    return {viewportRef, contentRef, edges};
}

export const ScrollArea = ({
    children,
    className,
    viewportClassName,
    overlayHeader,
    onRefresh,
    viewportRef: externalViewport,
    style,
    ...props
}: ScrollAreaProps) => {
    const mobile = useOptionalLayoutMedia()?.isMobileLayout ?? false;
    const headerExtent = useHeaderExtent(overlayHeader, mobile);
    const {viewportRef, contentRef, edges} = useScrollEdges(mobile, externalViewport);
    const areaRef = useRef<HTMLDivElement>(null);
    useScrollAreaUnderHeader(areaRef);
    const {gestureProps, indicator, refreshing} = usePullToRefresh(onRefresh, viewportRef);

    return (
        <div
            ref={areaRef}
            className={[
                'dg-scroll-area',
                headerExtent ? 'dg-scroll-area--under-header' : '',
                edges.top ? 'dg-scroll-area--fade-top' : '',
                edges.bottom ? 'dg-scroll-area--fade-bottom' : '',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
            {...props}
            style={{...style, '--dg-scroll-header-extent': `${headerExtent}px`} as CSSProperties}
        >
            <div
                {...gestureProps}
                aria-busy={refreshing || undefined}
                data-layout-debug-scroll-owner="workspace"
                data-layout-debug-scroll-axis="y"
                className={['dg-scroll-area__viewport', viewportClassName]
                    .filter(Boolean)
                    .join(' ')}
            >
                <div ref={contentRef} className="dg-scroll-area__content">
                    {indicator}
                    <NativeGlassScrollContent>{children}</NativeGlassScrollContent>
                </div>
            </div>
        </div>
    );
};
