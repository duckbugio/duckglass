import type {GlassIcon} from '@duckbugio/glass-icons';
import {icons} from '@duckbugio/glass-icons';
import type {SettingsRowIconTone} from '@duckbugio/glass-ui/settings';
import {type NavState, useManifest, useNavStateOf} from '../app/context';
import {t} from '../intl';
import {ACCOUNT_ID, MORE_ID, MORE_PATH} from './screen';
import type {GlassManifest, IconAnimation} from './types';

/** One navigation destination as the sidebar, drawer, dock and native tab bar draw it. */
export type NavItem = {
    id: string;
    title: string;
    /** The dock's word for it, when the title is too long for a tab. */
    shortTitle?: string;
    href: string;
    icon: GlassIcon;
    iconTone?: SettingsRowIconTone;
    iconAnimation?: IconAnimation;
    badge?: number;
    /** The first item of every group after the first. */
    separatorBefore?: boolean;
    group: string;
    /** On the first item of a group with a title. */
    groupTitle?: string;
    /** The account entry: drawn with its avatar. */
    avatar?: {src?: string; name: string};
};

/**
 * The visible sections in sidebar order (groups, then sections), with their live badges. The
 * section hooks ran once in the shell (`NavState`).
 */
export function navItems(manifest: GlassManifest, nav: NavState): NavItem[] {
    const items: NavItem[] = [];
    for (const group of manifest.groups) {
        let first = true;
        manifest.sections.forEach((section, index) => {
            const {visible, badge, href} = nav.sections[index] ?? {
                visible: true,
                badge: undefined,
                href: section.path,
            };
            if (section.group !== group.id || !visible) return;
            items.push({
                id: section.id,
                title: section.title(),
                shortTitle: section.shortTitle?.(),
                href,
                icon: section.icon,
                iconTone: section.iconTone,
                iconAnimation: section.iconAnimation,
                badge,
                separatorBefore: first && items.length > 0 ? true : undefined,
                group: group.id,
                groupTitle: first ? group.title?.() : undefined,
            });
            first = false;
        });
    }
    return items;
}

/** The navigation items of the running app. */
export function useNavItems(): NavItem[] {
    const manifest = useManifest();
    const nav = useNavStateOf();
    return navItems(manifest, nav);
}

/**
 * The account entry as a navigation item (the dock closes the first group with it). It opens the
 * person's settings, so where a workspace stands for the account it shows the person.
 */
export function useAccountItem(): NavItem | null {
    const {account, groups} = useManifest();
    const {avatar: owner, person} = useNavStateOf();
    const avatar = person ?? owner;
    if (!account || !avatar) return null;
    return {
        id: ACCOUNT_ID,
        title: account.title(),
        href: account.path,
        icon: account.icon ?? icons.user,
        group: groups[0]?.id ?? '',
        avatar: account.icon ? undefined : avatar,
    };
}

/** The sections a fixed dock leaves out, by group; the group without a name stands with the workspace. */
export function moreGroups(manifest: GlassManifest, items: NavItem[]) {
    return manifest.groups.flatMap(({id, title}) => {
        const rows = items.filter((item) => item.group === id && !manifest.dock?.includes(item.id));
        return rows.length ? [{id, title: title?.(), rows}] : [];
    });
}

/**
 * The dock of a phone: the manifest's fixed tabs and "More", else the siblings of the active
 * section's group; the first group ends with the account. Without a fixed dock the drawer owns
 * global navigation, so a screen outside every group has no dock.
 */
export function dockItems(
    manifest: GlassManifest,
    items: NavItem[],
    account: NavItem | null,
    activeId: string | null,
): NavItem[] {
    if (manifest.dock) {
        const tabs = manifest.dock.flatMap((id) => items.filter((item) => item.id === id));
        return [
            ...tabs,
            {id: MORE_ID, title: t('menu'), href: MORE_PATH, icon: icons.layoutGrid, group: ''},
        ];
    }
    const group =
        activeId === ACCOUNT_ID
            ? manifest.groups[0]?.id
            : items.find((item) => item.id === activeId)?.group;
    if (!group) return [];
    const siblings = items.filter((item) => item.group === group);
    return account && group === manifest.groups[0]?.id ? [...siblings, account] : siblings;
}
