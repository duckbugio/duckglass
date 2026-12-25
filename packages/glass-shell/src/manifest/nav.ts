import type {GlassIcon} from '@duckbugio/glass-icons';
import {icons} from '@duckbugio/glass-icons';
import {type NavState, useManifest, useNavStateOf} from '../app/context';
import {ACCOUNT_ID} from './screen';
import type {GlassManifest, IconAnimation} from './types';

/** One navigation destination as the sidebar, drawer, dock and native tab bar draw it. */
export type NavItem = {
    id: string;
    title: string;
    /** The dock's word for it, when the title is too long for a tab. */
    shortTitle?: string;
    href: string;
    icon: GlassIcon;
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

/**
 * The dock of a phone: the siblings of the active section's group; the first group ends with
 * the account. The drawer owns global navigation, so a screen outside every group has no dock.
 */
export function dockItems(
    manifest: GlassManifest,
    items: NavItem[],
    account: NavItem | null,
    activeId: string | null,
): NavItem[] {
    const group =
        activeId === ACCOUNT_ID
            ? manifest.groups[0]?.id
            : items.find((item) => item.id === activeId)?.group;
    if (!group) return [];
    const siblings = items.filter((item) => item.group === group);
    return account && group === manifest.groups[0]?.id ? [...siblings, account] : siblings;
}
