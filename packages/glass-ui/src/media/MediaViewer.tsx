import {type CSSProperties, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
    ArrowDown,
    ArrowUpRightFromSquare,
    ChevronLeft,
    ChevronRight,
    FileText,
    Minus,
    Plus,
    Xmark,
} from '../lib/icons';
import {Button, Icon, IconButton, type IconData} from '../core';
import {OverlaySurface} from '../core/overlaySurface';
import {t} from '../intl';
import {isTauriShell} from '../platform/isTauriShell';
import {NativePresentation, usePresentationDocument} from '../native/NativePresentation';
import {Pressable} from '../components/Pressable';
import {MAX_SCALE, PAGE_GAP, ZOOM_STEP} from './mediaZoom';
import {ViewerController} from './viewerController';
import './MediaViewer.scss';

/** One file of the list the viewer pages through. */
export type MediaViewerItem = {
    key: string;
    name: string;
    /** An image is zoomed, a video plays, any other file is a card with its download. */
    kind: 'image' | 'video' | 'file';
    /** The loaded media; absent while it loads or when it cannot be shown. */
    src?: string;
    /** The media could not be loaded: the file's card instead. */
    failed?: boolean;
    onDownload?: () => void;
    /**
     * The thumbnail the item is shown by on the page: the viewer zooms out of it and closes
     * back into it, and hides it while the viewer shows the item.
     */
    origin?: () => Element | null | undefined;
};

export type MediaViewerProps = {
    items: MediaViewerItem[];
    index: number;
    onIndexChange: (index: number) => void;
    onClose: () => void;
};

const icon = (data: IconData, size = 18) => <Icon data={data} size={size} />;

const showsImage = (item: MediaViewerItem | undefined) =>
    item?.kind === 'image' && Boolean(item.src) && !item.failed;

function FileCard({item}: {item: MediaViewerItem}) {
    return (
        <div className="dg-media-viewer__file" data-media-target="">
            <Icon data={FileText} size={40} />
            <span>{item.name}</span>
            {item.failed ? <span>{t('mediaViewer.unavailable')}</span> : null}
            {item.onDownload ? (
                <Button tone="secondary" onClick={item.onDownload}>
                    {t('mediaViewer.download')}
                </Button>
            ) : null}
        </div>
    );
}

function Thumbnails({
    items,
    index,
    onPick,
}: {
    items: MediaViewerItem[];
    index: number;
    onPick: (index: number) => void;
}) {
    const strip = useRef<HTMLDivElement>(null);
    useEffect(() => {
        strip.current
            ?.querySelector('[aria-current="true"]')
            ?.scrollIntoView?.({block: 'nearest', inline: 'center'});
    }, [index]);
    return (
        <div className="dg-media-viewer__thumbs" ref={strip}>
            {items.map((item, position) => (
                <Pressable
                    key={item.key}
                    className="dg-media-viewer__thumb"
                    aria-current={position === index}
                    aria-label={t('mediaViewer.position', {
                        index: position + 1,
                        count: items.length,
                    })}
                    onClick={() => onPick(position)}
                >
                    {item.kind === 'image' && item.src ? (
                        <img src={item.src} alt="" draggable={false} />
                    ) : (
                        icon(FileText)
                    )}
                </Pressable>
            ))}
        </div>
    );
}

type BarProps = {
    item: MediaViewerItem;
    position?: string;
    scale: number;
    controller: ViewerController;
};

function Bar({item, position, scale, controller}: BarProps) {
    return (
        <div className="dg-media-viewer__bar">
            <div className="dg-media-viewer__title">
                <span className="dg-media-viewer__name">{item.name}</span>
                {position ? (
                    <span className="dg-media-viewer__count" aria-live="polite">
                        {position}
                    </span>
                ) : null}
            </div>
            {showsImage(item) ? (
                <>
                    <IconButton
                        label={t('mediaViewer.zoomOut')}
                        disabled={scale <= 1.01}
                        onClick={() => controller.zoomBy(1 / ZOOM_STEP)}
                        iconContent={icon(Minus)}
                    />
                    <IconButton
                        label={t('mediaViewer.zoomIn')}
                        disabled={scale >= MAX_SCALE}
                        onClick={() => controller.zoomBy(ZOOM_STEP)}
                        iconContent={icon(Plus)}
                    />
                </>
            ) : null}
            {item.onDownload ? (
                <IconButton
                    label={t('mediaViewer.download')}
                    onClick={item.onDownload}
                    iconContent={icon(ArrowDown)}
                />
            ) : null}
            {item.src && !isTauriShell() ? (
                <IconButton
                    label={t('mediaViewer.openOriginal')}
                    href={item.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    iconContent={icon(ArrowUpRightFromSquare)}
                />
            ) : null}
            <IconButton
                label={t('common.close')}
                onClick={() => controller.close()}
                iconContent={icon(Xmark)}
            />
        </div>
    );
}

function Media({item, onReady}: {item: MediaViewerItem; onReady: () => void}) {
    const image = useRef<HTMLImageElement>(null);
    const shown = showsImage(item);
    const latest = useRef(onReady);
    latest.current = onReady;
    // A cached image may be complete before React listens; anything else shows at once.
    useLayoutEffect(() => {
        if (!shown || image.current?.complete) latest.current();
    }, [shown, item.src]);
    if (item.kind === 'file' || item.failed) return <FileCard item={item} />;
    if (!item.src)
        return (
            <span className="dg-media-viewer__loading" data-media-target="">
                {t('common.loading')}
            </span>
        );
    if (item.kind === 'video')
        return (
            <video
                className="dg-media-viewer__media"
                data-media-target=""
                src={item.src}
                controls
                autoPlay
                playsInline
                aria-label={item.name}
            />
        );
    return (
        <img
            ref={image}
            className="dg-media-viewer__media"
            data-media-target=""
            src={item.src}
            alt={item.name}
            draggable={false}
            onLoad={() => latest.current()}
        />
    );
}

/** Arrow keys page, +/− and 0 zoom; Escape is the overlay's own close. */
function useViewerKeys(controller: ViewerController) {
    // The viewer's own page on iOS and macOS (a presentation); the page itself on the web.
    const document = usePresentationDocument();
    useEffect(() => {
        const keydown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
            const keys: Record<string, () => void> = {
                ArrowLeft: () => controller.goTo(-1),
                ArrowRight: () => controller.goTo(1),
                '+': () => controller.zoomBy(ZOOM_STEP),
                '=': () => controller.zoomBy(ZOOM_STEP),
                '-': () => controller.zoomBy(1 / ZOOM_STEP),
                '0': () => controller.resetZoom(),
            };
            const action = keys[event.key];
            if (!action) return;
            event.preventDefault();
            action();
        };
        document.addEventListener('keydown', keydown);
        return () => document.removeEventListener('keydown', keydown);
    }, [controller, document]);
}

type Latest = MediaViewerProps & {setScale: (scale: number) => void; toggleChrome: () => void};

function useController(latest: {current: Latest}) {
    const [controller] = useState(
        () =>
            new ViewerController(latest.current.index, {
                count: () => latest.current.items.length,
                isImage: (index) => showsImage(latest.current.items[index]),
                origin: (index) => latest.current.items[index]?.origin?.(),
                commitIndex: (index) => latest.current.onIndexChange(index),
                closed: () => latest.current.onClose(),
                zoomChanged: (scale) => latest.current.setScale(scale),
                toggleChrome: () => latest.current.toggleChrome(),
            }),
    );
    return controller;
}

function Pages({
    items,
    index,
    controller,
    pager,
    track,
}: {
    items: MediaViewerItem[];
    index: number;
    controller: ViewerController;
    pager: {current: HTMLDivElement | null};
    track: {current: HTMLDivElement | null};
}) {
    const pages = [index - 1, index, index + 1].filter(
        (position) => position >= 0 && position < items.length,
    );
    return (
        <div
            ref={pager}
            className="dg-media-viewer__pager"
            onPointerDown={(event) => controller.down(event.nativeEvent)}
            onPointerMove={(event) => controller.move(event.nativeEvent)}
            onPointerUp={(event) => controller.up(event.nativeEvent)}
            onPointerCancel={(event) => controller.up(event.nativeEvent, true)}
        >
            <div ref={track} className="dg-media-viewer__track">
                {pages.map((position) => (
                    <div
                        key={items[position].key}
                        className="dg-media-viewer__page"
                        data-page={position}
                        aria-hidden={position === index ? undefined : true}
                        style={{'--dg-media-page': position} as CSSProperties}
                    >
                        <Media item={items[position]} onReady={() => controller.ready(position)} />
                    </div>
                ))}
            </div>
        </div>
    );
}

/** The bar, the arrows and the strip over the media; a tap hides them. */
function Chrome({
    items,
    index,
    shown,
    scale,
    controller,
}: {
    items: MediaViewerItem[];
    index: number;
    shown: boolean;
    scale: number;
    controller: ViewerController;
}) {
    const item = items[index];
    const count = items.length;
    return (
        <div className="dg-media-viewer__chrome" data-media-chrome="" inert={!shown}>
            <Bar
                item={item}
                position={count > 1 ? `${index + 1} / ${count}` : undefined}
                scale={scale}
                controller={controller}
            />
            {count > 1 ? (
                <>
                    <IconButton
                        className="dg-media-viewer__nav dg-media-viewer__nav--previous"
                        label={t('mediaViewer.previous')}
                        disabled={index === 0}
                        onClick={() => controller.goTo(-1)}
                        iconContent={icon(ChevronLeft, 22)}
                    />
                    <IconButton
                        className="dg-media-viewer__nav dg-media-viewer__nav--next"
                        label={t('mediaViewer.next')}
                        disabled={index === count - 1}
                        onClick={() => controller.goTo(1)}
                        iconContent={icon(ChevronRight, 22)}
                    />
                    <Thumbnails
                        items={items}
                        index={index}
                        onPick={(position) => controller.jump(position)}
                    />
                </>
            ) : null}
        </div>
    );
}

/** The viewer itself, in whatever page `MediaViewer` gives it. */
function ViewerSurface({items, index, onIndexChange, onClose}: MediaViewerProps) {
    const frame = useRef<HTMLDivElement>(null);
    const pager = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const backdrop = useRef<HTMLDivElement>(null);
    const [chrome, setChrome] = useState(true);
    const [scale, setScale] = useState(1);
    const latest = useRef<Latest>({
        items,
        index,
        onIndexChange,
        onClose,
        setScale,
        toggleChrome: () => setChrome((shown) => !shown),
    });
    latest.current = {...latest.current, items, index, onIndexChange, onClose};
    const controller = useController(latest);
    useViewerKeys(controller);
    useLayoutEffect(() => {
        if (!frame.current || !pager.current || !track.current || !backdrop.current)
            return undefined;
        controller.attach({
            frame: frame.current,
            pager: pager.current,
            track: track.current,
            backdrop: backdrop.current,
        });
        return () => controller.detach();
    }, [controller]);
    useLayoutEffect(() => controller.sync(index), [controller, index, items.length]);
    const item = items[index];
    if (!item) return null;
    return (
        <OverlaySurface
            open
            onOpenChange={(open) => !open && controller.close()}
            className="dg-media-viewer dg-modal--bare"
            contentClassName="dg-media-viewer__surface dg-modal__surface--bare"
            title={item.name}
            disableOutsideClick
            focusSurface
        >
            <div
                ref={frame}
                className="dg-media-viewer__frame"
                data-theme="dark"
                data-chrome={chrome ? undefined : 'hidden'}
                data-zoomed={scale > 1.01 || undefined}
                style={{'--dg-media-gap': `${PAGE_GAP}px`} as CSSProperties}
            >
                <div ref={backdrop} className="dg-media-viewer__backdrop" />
                <Pages
                    items={items}
                    index={index}
                    controller={controller}
                    pager={pager}
                    track={track}
                />
                <Chrome
                    items={items}
                    index={index}
                    shown={chrome}
                    scale={scale}
                    controller={controller}
                />
            </div>
        </OverlaySurface>
    );
}

/** Over everything, the sheets of iOS included (build 1364): its own full-screen page there. */
const FULL_SCREEN = {
    mode: 'large',
    expandable: false,
    dismissible: false,
    controlled: false,
    fullScreen: true,
} as const;

/**
 * The full-screen viewer of a list's images and videos (task attachments, chat files), as the
 * iOS Photos and Telegram galleries behave (build 1364): it zooms out of the tapped thumbnail
 * and closes back into it; a drag down or up closes it, the picture following the finger and
 * the black backdrop fading by the distance; a tap shows or hides the bar and the strip; a
 * double tap zooms to the point; a pinch resists past its limits and springs back; a zoomed
 * picture pans with momentum, its edges resisting; a fitted one pages sideways with a gap
 * between the pages. Every frame is a transform or an opacity, written outside React. On a
 * desktop: arrows, keys, click to zoom, ⌘/Ctrl + wheel, a trackpad pinch, Esc. One component on
 * web, macOS, iPhone and iPad.
 */
export function MediaViewer(props: MediaViewerProps) {
    return (
        <NativePresentation open sheet={FULL_SCREEN}>
            <ViewerSurface {...props} />
        </NativePresentation>
    );
}
