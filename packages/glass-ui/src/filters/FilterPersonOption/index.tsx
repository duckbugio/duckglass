import {Avatar, type AvatarKind, type AvatarProps} from '../../components/Avatar';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Tooltip} from '../../core/overlays';

import './FilterPersonOption.scss';

export type FilterPersonMetadata = {
    name?: string;
    userId?: string;
    kind?: AvatarKind;
    src?: string;
    icon?: AvatarProps['icon'];
};

export type FilterPersonOptionProps = FilterPersonMetadata & {
    name: string;
    label?: string;
    tooltip?: string;
};

export const FilterPersonOption = ({
    name,
    label = name,
    userId,
    kind,
    src,
    icon,
    tooltip,
}: FilterPersonOptionProps) => (
    <span className="dg-filter-person-option">
        <span aria-hidden="true">
            <Avatar
                name={name}
                entityId={src ? undefined : userId}
                kind={kind}
                src={src}
                icon={icon}
                size={22}
            />
        </span>
        {tooltip ? (
            <Tooltip content={tooltip} openDelay={TOOLTIP_OPEN_DELAY}>
                <span className="dg-filter-person-option__label">{label}</span>
            </Tooltip>
        ) : (
            <span className="dg-filter-person-option__label">{label}</span>
        )}
    </span>
);
