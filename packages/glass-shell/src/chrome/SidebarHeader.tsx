import {icons} from '@duckbugio/glass-icons';
import {
    FloatingTooltip,
    Pressable,
    ShortcutHint,
    SvgIcon,
    getAriaKeyShortcut,
} from '@duckbugio/glass-ui';
import {nativeTooltipTitle, useNativeGlassControl} from '@duckbugio/glass-ui/native';
import {type FC, useRef} from 'react';
import {useManifest} from '../app/context';
import {t} from '../intl';

const LEFT_SIDEBAR_SHORTCUT_KEYS = ['mod', 'B'] as const;

/** The app's mark: its own artwork, or nothing. A lone initial is never a mark. */
export const BrandMark = () => {
    const {app} = useManifest();
    if (app.mark === undefined || app.mark === null) return null;
    return (
        <span className="dg-shell-brand-mark" aria-hidden="true">
            {app.mark}
        </span>
    );
};

const PanelIcon = ({size, className}: {size: number; className?: string}) => (
    <SvgIcon icon={icons.panelLeft} size={size} className={className} />
);

const SidebarToggle: FC<{collapsed: boolean; onToggle: () => void}> = ({collapsed, onToggle}) => {
    const label = t(collapsed ? 'expandSidebar' : 'collapseSidebar');
    const toggleRef = useRef<HTMLButtonElement>(null);
    const nativeToggle = useNativeGlassControl(toggleRef, {
        label,
        tooltip: nativeTooltipTitle(label, LEFT_SIDEBAR_SHORTCUT_KEYS),
        symbol: 'sidebar.left',
        onActivate: onToggle,
    });
    return (
        <Pressable
            ref={toggleRef}
            {...nativeToggle}
            type="button"
            className="dg-shell-sidebar__head-button"
            onClick={onToggle}
            aria-label={label}
            aria-keyshortcuts={getAriaKeyShortcut(LEFT_SIDEBAR_SHORTCUT_KEYS)}
        >
            <PanelIcon size={22} />
        </Pressable>
    );
};

export const SidebarHeader: FC<{
    collapsed: boolean;
    forceRail: boolean;
    railInteractive: boolean;
    onNativeHover: (entered: boolean) => void;
    onToggle: () => void;
}> = ({collapsed, forceRail, railInteractive, onNativeHover, onToggle}) => {
    const {app} = useManifest();
    const expandLabel = t('expandSidebar');
    const brandRef = useRef<HTMLButtonElement>(null);
    const nativeBrand = useNativeGlassControl(brandRef, {
        label: expandLabel,
        tooltip: nativeTooltipTitle(expandLabel, LEFT_SIDEBAR_SHORTCUT_KEYS),
        symbol: 'sidebar.left',
        enabled: collapsed && !forceRail && railInteractive,
        onActivate: onToggle,
        onHover: onNativeHover,
    });

    return (
        <FloatingTooltip
            className="dg-control-tooltip"
            anchorSelector="button"
            content={(anchor) => (
                <ShortcutHint keys={LEFT_SIDEBAR_SHORTCUT_KEYS}>
                    {anchor?.getAttribute('aria-label')}
                </ShortcutHint>
            )}
        >
            <div className="dg-shell-sidebar__head">
                {collapsed && !forceRail ? (
                    <Pressable
                        type="button"
                        className="dg-shell-sidebar__brand-toggle"
                        // With no mark the rail shows the open-sidebar icon at rest.
                        data-bare={app.mark === undefined || app.mark === null ? '' : undefined}
                        ref={brandRef}
                        {...nativeBrand}
                        onClick={onToggle}
                        aria-label={expandLabel}
                        aria-keyshortcuts={getAriaKeyShortcut(LEFT_SIDEBAR_SHORTCUT_KEYS)}
                    >
                        <BrandMark />
                        <PanelIcon size={24} className="dg-shell-sidebar__brand-open-icon" />
                    </Pressable>
                ) : (
                    <BrandMark />
                )}
                <span className="dg-shell-sidebar__brand">{app.name}</span>
                <div className="dg-shell-sidebar__head-actions">
                    {forceRail ? null : <SidebarToggle collapsed={collapsed} onToggle={onToggle} />}
                </div>
            </div>
        </FloatingTooltip>
    );
};
