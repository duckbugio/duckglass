import {FloatingTooltip} from '../components/FloatingTooltip';
import {IconButton} from '../core/Button';
import {type CSSProperties, type FC, type ReactNode, useMemo, useRef, useState} from 'react';
import type {NavigationItem} from '@duckbugio/glass-native';
import {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
import {useNativeGlassControl} from '../native/useNativeGlassControl';
import {nativeTooltipTitle} from '../native/nativeTooltipTitle';

import {ShortcutHint, getAriaKeyShortcut} from '../components/ShortcutHint';
import {RailResizeHandle} from './RailResizeHandle';
import './PageFrame.scss';

type ShortcutKey = 'mod' | 'alt' | 'shift' | 'B';

export type RailLayoutProps = {
    children: ReactNode;
    island: ReactNode;
    islandId: string;
    side?: 'left' | 'right';
    enabled?: boolean;
    open: boolean;
    isMobile: boolean;
    isCompactTablet: boolean;
    width: number;
    label: string;
    toggleIcon: (interactive: boolean) => ReactNode;
    onToggle: () => void;
    onWidthChange: (width: number) => void;
    onResizingChange: (resizing: boolean) => void;
    attention?: boolean;
    filterActive?: boolean;
    attentionLabel?: string;
    filterActiveLabel?: string;
    shortcutKeys?: readonly ShortcutKey[];
    resizing?: boolean;
    className?: string;
    /** A class on the main column (`.dg-rail-layout__main`). */
    mainClassName?: string;
    /** Paints the scroll plane below the toolbar while preserving its initial content offset. */
    toolbarOverlay?: boolean;
    /** Bottom space reserved inside the workspace, in CSS pixels. Content is flush by default. */
    workspaceBottomInset?: number;
    style?: CSSProperties;
};

type RailToggleProps = Pick<
    RailLayoutProps,
    | 'attention'
    | 'attentionLabel'
    | 'filterActive'
    | 'filterActiveLabel'
    | 'islandId'
    | 'label'
    | 'onToggle'
    | 'open'
    | 'shortcutKeys'
    | 'toggleIcon'
    | 'side'
>;

const RailToggle: FC<RailToggleProps> = ({
    attention,
    attentionLabel,
    filterActive,
    filterActiveLabel,
    islandId,
    label,
    onToggle,
    open,
    shortcutKeys,
    toggleIcon,
    side,
}) => {
    const [interactive, setInteractive] = useState(false);
    const statusLabel = [attention ? attentionLabel : '', filterActive ? filterActiveLabel : '']
        .filter(Boolean)
        .join('. ');
    const accessibleLabel = statusLabel ? `${label}. ${statusLabel}` : label;
    const buttonRef = useRef<HTMLButtonElement>(null);
    const indicators = useMemo(() => {
        const values: NonNullable<NavigationItem['indicators']> = [];
        if (!open && filterActive) values.push('accent');
        if (!open && attention) values.push('attention');
        return values;
    }, [open, attention, filterActive]);
    const native = useNativeGlassControl(buttonRef, {
        label: accessibleLabel,
        tooltip: nativeTooltipTitle(accessibleLabel, shortcutKeys),
        symbol: side === 'left' ? 'sidebar.left' : 'sidebar.right',
        indicators,
        onActivate: onToggle,
    });

    return (
        <FloatingTooltip
            className="dg-control-tooltip"
            anchorSelector="button"
            content={
                shortcutKeys ? <ShortcutHint keys={shortcutKeys}>{label}</ShortcutHint> : label
            }
        >
            <div className="dg-rail-layout__toggle-shell">
                <IconButton
                    ref={buttonRef}
                    {...native}
                    tone={open ? 'ghost' : 'secondary'}
                    type="button"
                    className={`dg-rail-layout__toggle${open ? ' dg-rail-layout__toggle--open' : ''}`}
                    data-ui-token-role="dg-control-material"
                    onClick={onToggle}
                    onPointerEnter={() => setInteractive(true)}
                    onPointerLeave={() => setInteractive(false)}
                    onFocus={(event) =>
                        setInteractive(event.currentTarget.matches(':focus-visible'))
                    }
                    onBlur={() => setInteractive(false)}
                    aria-label={accessibleLabel}
                    aria-keyshortcuts={shortcutKeys ? getAriaKeyShortcut(shortcutKeys) : undefined}
                    aria-controls={islandId}
                    aria-expanded={open}
                    aria-pressed={open}
                >
                    {toggleIcon(interactive)}
                    {!open && (attention || filterActive) ? (
                        <span className="dg-rail-layout__indicators" aria-hidden="true">
                            {filterActive ? (
                                <span className="dg-rail-layout__indicator dg-rail-layout__indicator--filter" />
                            ) : null}
                            {attention ? (
                                <span className="dg-rail-layout__indicator dg-rail-layout__indicator--attention" />
                            ) : null}
                        </span>
                    ) : null}
                </IconButton>
            </div>
        </FloatingTooltip>
    );
};

const classes = (...values: Array<string | undefined | false>) => values.filter(Boolean).join(' ');
const toolbarOverlayClass = (enabled: boolean | undefined) =>
    enabled ? 'dg-rail-layout--toolbar-overlay' : undefined;
const railStateClass = (open: boolean) =>
    open ? 'dg-rail-layout--open' : 'dg-rail-layout--closed';
const railSideClass = (side: 'left' | 'right' | undefined) =>
    side === 'left' ? 'dg-rail-layout--left' : undefined;

type RailContainerProps = Pick<RailLayoutProps, 'island' | 'islandId'> & {
    open: boolean;
};

const RailContainer: FC<RailContainerProps> = ({island, islandId, open}) => (
    <div
        id={islandId}
        data-layout-debug-layer="rail"
        className={classes('dg-rail-layout__rail', open && 'dg-rail-layout__rail--open')}
        aria-hidden={!open}
        inert={open ? undefined : true}
    >
        {island}
    </div>
);

export const RailLayout: FC<RailLayoutProps> = ({
    children,
    island,
    islandId,
    enabled = true,
    side,
    open,
    isMobile,
    isCompactTablet,
    width,
    label,
    toggleIcon,
    onToggle,
    onWidthChange,
    onResizingChange,
    resizing = false,
    className,
    mainClassName,
    toolbarOverlay,
    workspaceBottomInset = 0,
    style,
    ...statusProps
}) => {
    const glassMaterial = useLiquidGlassMaterial();
    const effectiveOpen = enabled && open;
    const toggleVisible = enabled && !isMobile;
    const splitterVisible = toggleVisible && effectiveOpen && !isCompactTablet;
    const stateClassName = railStateClass(effectiveOpen);
    const rootStyle = {
        ...style,
        '--dg-right-rail-width': effectiveOpen ? `${width}px` : '0px',
        '--dg-bottom-inset': `${Math.max(0, workspaceBottomInset)}px`,
    } as CSSProperties;

    return (
        <div
            data-glass-material={glassMaterial || undefined}
            data-layout-debug-layer="frame"
            className={classes(
                'dg-rail-layout',
                railSideClass(side),
                stateClassName,
                toggleVisible && 'dg-rail-layout--toggle-enabled',
                toolbarOverlayClass(toolbarOverlay),
                resizing && 'dg-rail-layout--resizing',
                className,
            )}
            style={rootStyle}
        >
            <div
                className={classes('dg-rail-layout__main', mainClassName)}
                data-layout-debug-layer="workspace"
            >
                {children}
            </div>
            {toggleVisible && (
                <RailToggle
                    {...statusProps}
                    side={side}
                    islandId={islandId}
                    label={label}
                    onToggle={onToggle}
                    open={effectiveOpen}
                    toggleIcon={toggleIcon}
                />
            )}
            {splitterVisible && (
                <RailResizeHandle
                    side={side}
                    width={width}
                    onWidthChange={onWidthChange}
                    onResizingChange={onResizingChange}
                />
            )}
            {toggleVisible && (
                <RailContainer island={island} islandId={islandId} open={effectiveOpen} />
            )}
        </div>
    );
};
