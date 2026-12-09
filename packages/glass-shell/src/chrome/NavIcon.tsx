import {SvgIcon} from '@duckbugio/glass-ui';
import type {NavItem} from '../manifest/nav';

/** A section's icon: its animation when the manifest gives one, else the still artwork. */
export function NavIcon({
    item,
    active = false,
    replay = 0,
    size = 24,
}: {
    item: Pick<NavItem, 'icon' | 'iconAnimation'>;
    active?: boolean;
    replay?: number;
    size?: number;
}) {
    const Animated = item.iconAnimation?.render;
    return Animated ? (
        <Animated icon={item.icon} active={active} replay={replay} size={size} />
    ) : (
        <SvgIcon icon={item.icon} size={size} />
    );
}
