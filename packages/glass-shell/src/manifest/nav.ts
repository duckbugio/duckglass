import type {GlassIcon} from '@duckbug/glass-icons';
import {icons} from '@duckbug/glass-icons';
import {ACCOUNT_ID} from './screen';
import type {GlassManifest, IconAnimation} from './types';

/** One navigation destination as the sidebar, drawer, dock and native tab bar draw it. */
export type NavItem = {
    id: string;
    title: string;
    href: string;
    icon: GlassIcon;
    iconAnimation?: IconAnimation;
    badge?: number;
    /** The first item of every group after the first. */
    separatorBefore?: boolean;
    group: string;
    /** The account entry: drawn with its avatar. */
    avatar?: {src?: string; name: string};
};

/**
 * The visible sections in sidebar order (groups, then sections), with their live badges.
 * Calls each section's `useVisible` and `useBadge` hooks; a manifest is static, so the order of
 * those calls never changes.
 */
export function useNavItems(manifest: GlassManifest): NavItem[] {
    const states = manifest.sections.map((section) => ({
        section,
        visible: section.useVisible ? section.useVisible() : true,
        badge: section.useBadge ? section.useBadge() : undefined,
    }));
    const items: NavItem[] = [];
    for (const group of manifest.groups) {
        let first = true;
        for (const {section, visible, badge} of states) {
            if (section.group !== group.id || !visible) continue;
            items.push({
                id: section.id,
                title: section.title(),
                href: section.path,
                icon: section.icon,
                iconAnimation: section.iconAnimation,
                badge,
                separatorBefore: first && items.length > 0 ? true : undefined,
                group: group.id,
            });
            first = false;
        }
    }
    return items;
}

/** The account entry as a navigation item (the dock closes the first group with it). */
export function useAccountItem(manifest: GlassManifest): NavItem | null {
    const account = manifest.account;
    const avatar = account?.useAvatar();
    if (!account || !avatar) return null;
    return {
        id: ACCOUNT_ID,
        title: account.title(),
        href: account.path,
        icon: icons.user,
        group: manifest.groups[0]?.id ?? '',
        avatar,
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
