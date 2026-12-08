import {Avatar, type AvatarProps} from '../../components/Avatar';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Tooltip} from '../../core/overlays';

import './FilterPersonOption.scss';

export type FilterParticipantMetadata = {
    name?: string;
    userId?: string;
    kind?: 'users' | 'organization-agents';
    src?: string;
    icon?: AvatarProps['icon'];
};

export type FilterPersonOptionProps = FilterParticipantMetadata & {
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
    <span className="filter-participant-option">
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
                <span className="filter-participant-option__label">{label}</span>
            </Tooltip>
        ) : (
            <span className="filter-participant-option__label">{label}</span>
        )}
    </span>
);
