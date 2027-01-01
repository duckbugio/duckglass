import {icons} from '@duckbugio/glass-icons';
import {Dialog, type MenuItem, Pressable, SvgIcon} from '@duckbugio/glass-ui';
import {useNativeGlassControl} from '@duckbugio/glass-ui/native';
import {type FC, type ReactNode, useCallback, useRef, useState} from 'react';
import {useManifest, useNavStateOf} from '../app/context';
import type {AccountSlot} from '../manifest/types';
import {t} from '../intl';
import {AccountMark, AccountMenu, type Identity} from './Account';

/** The picture in a capsule with a name, and the one that stands alone. */
const CAPSULE_PICTURE = 30;
const ROUND_PICTURE = 38;

/** A capsule of the system's glass (web glass elsewhere) that opens a sheet as tall as its content. */
const GlassEntry: FC<{
    identity: Identity;
    label: string;
    title: string;
    /** The picture alone, in a circle. */
    round?: boolean;
    children: (close: () => void) => ReactNode;
}> = ({identity, label, title, round = false, children}) => {
    const icon = useManifest().account?.icon;
    const trigger = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const show = useCallback(() => setOpen(true), []);
    const close = useCallback(() => setOpen(false), []);
    const size = round ? ROUND_PICTURE : CAPSULE_PICTURE;
    const native = useNativeGlassControl(trigger, {
        label: round ? label : identity.title,
        symbol: 'person.crop.circle',
        compact: round,
        disclosure: !round,
        iconSize: size,
        picture: !icon,
        onActivate: show,
    });
    return (
        <>
            <Pressable
                {...native}
                ref={trigger}
                type="button"
                className={`dg-shell-profile__identity${round ? ' dg-shell-profile__identity--round' : ''}`}
                aria-label={label}
                aria-expanded={open}
                aria-haspopup="menu"
                onClick={show}
            >
                <AccountMark
                    className="dg-shell-profile__avatar"
                    size={size}
                    avatar={identity.avatar}
                />
                {round ? null : (
                    <>
                        <span className="dg-shell-profile__meta">
                            <strong>{identity.title}</strong>
                        </span>
                        <SvgIcon icon={icons.chevronDown} size={14} />
                    </>
                )}
            </Pressable>
            <Dialog open={open} size="s" title={title} onClose={close}>
                <Dialog.Header caption={title} />
                <Dialog.Body>
                    <div className="dg-profile-layer">{children(close)}</div>
                </Dialog.Body>
            </Dialog>
        </>
    );
};

/** The app's switcher of workspaces, as the sheet shows it. */
export const WorkspaceMenu = ({close}: {close: () => void}) => {
    const Content = useManifest().account?.menu;
    return Content ? (
        <div className="dg-shell-profile-menu dg-shell-profile-menu--open">
            <div className="dg-shell-profile-menu__content">
                <Content close={close} />
            </div>
        </div>
    ) : null;
};

const labelOf = ({title, subtitle}: Identity) => (subtitle ? `${title}, ${subtitle}` : title);

function MobileAccountSlot({account}: {account: AccountSlot}) {
    const nav = useNavStateOf();
    const items: MenuItem[] = account.useMenu?.() ?? [];
    const avatar = nav.avatar ?? {name: ''};
    const {person} = nav;
    const entity: Identity = {title: avatar.name, avatar};
    // The email belongs to the person, whichever capsule stands for them.
    const owner = person ?? avatar;
    const identity: Identity = {title: owner.name, subtitle: nav.subtitle, avatar: owner};
    const Content = account.menu;
    const split = Boolean(person && Content);
    return (
        <>
            {split ? (
                <GlassEntry
                    identity={entity}
                    label={entity.title}
                    title={account.workspace?.title() ?? t('account')}
                >
                    {(close) => <WorkspaceMenu close={close} />}
                </GlassEntry>
            ) : null}
            <GlassEntry
                identity={identity}
                label={labelOf(identity)}
                title={t('account')}
                round={split}
            >
                {(close) => (
                    <AccountMenu
                        identity={identity}
                        path={account.path}
                        items={items}
                        content={split ? undefined : Content}
                        open
                        avatarSize={52}
                        onClose={close}
                    />
                )}
            </GlassEntry>
        </>
    );
}

/**
 * The foot of the phone's menu: the workspace at the leading edge with the app's switcher, the
 * person at the trailing one with their account. An app without `workspace` has one capsule.
 */
export const MobileAccount = () => {
    const account = useManifest().account;
    return account ? <MobileAccountSlot account={account} /> : null;
};
