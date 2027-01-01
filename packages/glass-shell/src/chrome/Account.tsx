import {icons} from '@duckbugio/glass-icons';
import {Avatar, type MenuItem, Pressable, SvgIcon} from '@duckbugio/glass-ui';
import {useOverlayLayer} from '@duckbugio/glass-ui/internal';
import {
    type ComponentType,
    type FC,
    type KeyboardEvent,
    type MouseEvent,
    type RefObject,
    useEffect,
    useRef,
    useState,
} from 'react';
import {useNavigate} from 'react-router';
import {useManifest, useNavStateOf} from '../app/context';
import {useSpaLinkProps} from '../router/links';

/** The account's picture or initials, or the manifest's account icon in an app without pictures. */
export function AccountMark({
    avatar,
    size,
    className,
}: {
    avatar: {src?: string; name: string};
    size: number;
    className?: string;
}) {
    const icon = useManifest().account?.icon;
    if (!icon)
        return <Avatar className={className} name={avatar.name} src={avatar.src} size={size} />;
    return (
        <span
            className={['dg-shell-account-icon', className].filter(Boolean).join(' ')}
            aria-hidden="true"
        >
            <SvgIcon icon={icon} size={Math.round(size * 0.7)} />
        </span>
    );
}

/** The account popup of the desktop sidebar: a non-modal layer closed by Escape or outside. */
const useAccountMenu = () => {
    const menuRef = useRef<HTMLDivElement>(null);
    const menuPanelRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const keyboardOpenRef = useRef(false);
    const [menuOpen, setMenuOpen] = useState(false);
    useOverlayLayer({
        open: menuOpen,
        ref: menuPanelRef,
        anchor: triggerRef.current,
        onClose: (restoreFocus) => {
            setMenuOpen(false);
            if (restoreFocus !== false) triggerRef.current?.focus();
        },
    });
    useEffect(() => {
        if (!menuOpen) return undefined;
        const closeOnPointerDown = (event: PointerEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
        };
        document.addEventListener('pointerdown', closeOnPointerDown);
        return () => document.removeEventListener('pointerdown', closeOnPointerDown);
    }, [menuOpen]);
    useEffect(() => {
        if (!menuOpen || !keyboardOpenRef.current) return undefined;
        const frame = window.requestAnimationFrame(() => {
            menuPanelRef.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
        });
        return () => window.cancelAnimationFrame(frame);
    }, [menuOpen]);
    const toggleMenu = (event: MouseEvent<HTMLButtonElement>) => {
        keyboardOpenRef.current = event.detail === 0;
        setMenuOpen((open) => !open);
    };
    return {menuRef, menuPanelRef, triggerRef, menuOpen, setMenuOpen, toggleMenu};
};

const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    // The app's own content keeps its keys (a field, a sortable list) unless a menu item has focus.
    const target = event.target as HTMLElement;
    if (target.closest('.dg-shell-profile-menu__content') && !target.matches('[role^="menuitem"]'))
        return;
    const items = Array.from(
        event.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)'),
    );
    if (!items.length) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Home') items[0]?.focus();
    else if (event.key === 'End') items.at(-1)?.focus();
    else {
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        items[(index + direction + items.length) % items.length]?.focus();
    }
};

export type Identity = {title: string; subtitle?: string; avatar: {src?: string; name: string}};

export const AccountMenu: FC<{
    identity: Identity;
    path: string;
    items: MenuItem[];
    content?: ComponentType<{close: () => void}>;
    open: boolean;
    panelRef?: RefObject<HTMLDivElement | null>;
    /** The picture on the account card: larger in the phone's sheet. */
    avatarSize?: number;
    onClose: () => void;
}> = ({identity, path, items, content: Content, open, panelRef, avatarSize = 40, onClose}) => {
    const link = useSpaLinkProps();
    return (
        <div
            ref={panelRef}
            className={`dg-shell-profile-menu${open ? ' dg-shell-profile-menu--open' : ''}`}
            role="menu"
            aria-hidden={!open}
            inert={!open}
            onKeyDown={moveFocus}
        >
            <a
                className="dg-shell-account-card"
                role="menuitem"
                {...link(path, {onNavigate: onClose})}
            >
                <AccountMark avatar={identity.avatar} size={avatarSize} />
                <span className="dg-shell-account-card__text">
                    <span className="dg-shell-account-card__title">{identity.title}</span>
                    {identity.subtitle ? (
                        <span className="dg-shell-account-card__subtitle">{identity.subtitle}</span>
                    ) : null}
                </span>
                <SvgIcon
                    icon={icons.chevronRight}
                    size={16}
                    className="dg-shell-account-card__chevron"
                />
            </a>
            {Content && open ? (
                <>
                    <div className="dg-shell-profile-menu__divider" />
                    <div className="dg-shell-profile-menu__content">
                        <Content close={onClose} />
                    </div>
                </>
            ) : null}
            {items.length ? <div className="dg-shell-profile-menu__divider" /> : null}
            {items.map((item, index) =>
                item.type === 'separator' ? (
                    <div key={item.id ?? index} className="dg-shell-profile-menu__divider" />
                ) : (
                    <Pressable
                        key={item.id ?? index}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        data-theme={item.theme}
                        className="dg-shell-profile-menu__item"
                        onClick={() => {
                            onClose();
                            item.action?.();
                        }}
                    >
                        {item.iconStart}
                        <span>{item.text}</span>
                    </Pressable>
                ),
            )}
        </div>
    );
};

/**
 * The account slot: the identity at the foot of the sidebar with the account card and
 * the app's menu. The phone's menu has its own (`MobileAccount`).
 */
export const AccountEntry: FC<{collapsed: boolean}> = ({collapsed}) => {
    const account = useManifest().account;
    if (!account) return null;
    return <AccountIdentity collapsed={collapsed} account={account} />;
};

const IdentityTooltip = ({title}: {title: string}) => (
    <span id="dg-shell-profile-tooltip" role="tooltip" className="dg-shell-sidebar__tooltip">
        {title}
    </span>
);

function AccountIdentity({
    collapsed,
    account,
}: {
    collapsed: boolean;
    account: NonNullable<ReturnType<typeof useManifest>['account']>;
}) {
    const navigate = useNavigate();
    const nav = useNavStateOf();
    const avatar = nav.avatar ?? {name: ''};
    const identity: Identity = {title: avatar.name, subtitle: nav.subtitle, avatar};
    // The card opens the person's account, so it shows them even where a workspace stands at the foot.
    const owner = nav.person ?? avatar;
    const items = account.useMenu?.() ?? [];
    const menu = useAccountMenu();
    const label = identity.subtitle ? `${identity.title}, ${identity.subtitle}` : identity.title;
    const close = () => menu.setMenuOpen(false);
    return (
        <div className="dg-shell-profile" ref={menu.menuRef}>
            <Pressable
                ref={menu.triggerRef}
                type="button"
                className="dg-shell-profile__identity"
                aria-label={collapsed ? label : undefined}
                aria-describedby={collapsed ? 'dg-shell-profile-tooltip' : undefined}
                aria-expanded={menu.menuOpen}
                aria-haspopup="menu"
                onClick={(event) => {
                    if (items.length || account.menu) menu.toggleMenu(event);
                    else navigate(account.path);
                }}
            >
                <AccountMark
                    className="dg-shell-profile__avatar"
                    size={28}
                    avatar={identity.avatar}
                />
                <span className="dg-shell-profile__meta">
                    <strong>{identity.title}</strong>
                    {identity.subtitle ? <span>{identity.subtitle}</span> : null}
                </span>
            </Pressable>
            {collapsed ? <IdentityTooltip title={identity.title} /> : null}
            <AccountMenu
                identity={{title: owner.name, subtitle: nav.subtitle, avatar: owner}}
                path={account.path}
                items={items}
                content={account.menu}
                open={menu.menuOpen}
                panelRef={menu.menuPanelRef}
                onClose={close}
            />
        </div>
    );
}
