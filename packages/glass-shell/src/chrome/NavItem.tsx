import {formatCompactCount} from '@duckbugio/glass-intl/number';
import {Avatar, Tooltip, shouldHandleSpaLinkNavigation} from '@duckbugio/glass-ui';
import {type CSSProperties, type FC, type ReactNode, useReducer, useState} from 'react';
import {Link} from 'react-router';
import type {NavItem as NavItemData} from '../manifest/nav';
import {NavIcon} from './NavIcon';

const TOOLTIP_OPEN_DELAY = 200;

export type BadgeMotionOrder = {enter: number; exit: number};

const isFocusVisible = (element: Element) => element.matches(':focus-visible');

const NavBadge: FC<{count?: number; order: BadgeMotionOrder}> = ({count = 0, order}) =>
    count > 0 ? (
        // The badge floats over its link, so the tooltip anchors to it, not its wrapper.
        <Tooltip
            content={String(count)}
            anchorSelector=".dg-shell-nav__badge"
            openDelay={TOOLTIP_OPEN_DELAY}
        >
            <span
                className="dg-shell-nav__badge"
                aria-label={String(count)}
                style={
                    {
                        '--dg-shell-badge-enter-order': order.enter,
                        '--dg-shell-badge-exit-order': order.exit,
                    } as CSSProperties
                }
            >
                {formatCompactCount(count)}
            </span>
        </Tooltip>
    ) : null;

/** The icon of an item: the account's avatar, else the section's (animated) artwork. */
const ItemIcon = ({item, active, replay}: {item: NavItemData; active: boolean; replay: number}) =>
    item.avatar ? (
        <Avatar name={item.avatar.name} src={item.avatar.src} size={28} />
    ) : (
        <NavIcon item={item} active={active} replay={replay} size={24} />
    );

export const NavItem: FC<{
    item: NavItemData;
    active: boolean;
    collapsed: boolean;
    badgeOrder: BadgeMotionOrder;
    onNavigate?: () => void;
    onReselect?: (id: string) => void;
    className?: string;
    icon?: ReactNode;
    /** The history state the link leaves. */
    state?: unknown;
}> = ({item, active, collapsed, badgeOrder, onNavigate, onReselect, className, icon, state}) => {
    const [replay, bump] = useReducer((value: number) => value + 1, 0);
    const [interactive, setInteractive] = useState(false);

    return (
        <Link
            to={item.href}
            state={state}
            data-native-glass-item={item.id}
            className={`dg-shell-nav__item${active ? ' dg-shell-nav__item--active' : ''}${className ? ` ${className}` : ''}`}
            onClick={(event) => {
                if (shouldHandleSpaLinkNavigation(event)) {
                    bump();
                    if (active && onReselect) {
                        event.preventDefault();
                        onReselect(item.id);
                        return;
                    }
                    onNavigate?.();
                }
            }}
            aria-current={active ? 'page' : undefined}
            aria-label={collapsed ? item.title : undefined}
            onPointerEnter={() => setInteractive(true)}
            onPointerLeave={() => setInteractive(false)}
            onFocus={(event) => setInteractive(isFocusVisible(event.currentTarget))}
            onBlur={() => setInteractive(false)}
        >
            <span className="dg-shell-nav__icon">
                {icon ?? <ItemIcon item={item} active={interactive} replay={replay} />}
            </span>
            <span className="dg-shell-nav__label">{item.title}</span>
            <NavBadge count={item.badge} order={badgeOrder} />
        </Link>
    );
};
