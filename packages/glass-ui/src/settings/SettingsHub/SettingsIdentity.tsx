import {Avatar, type AvatarProps} from '../../components/Avatar';
import {Icon, Skeleton} from '../../core';
import type {IconSource} from '../../lib/icons';
import './SettingsHub.scss';

type Props = Pick<AvatarProps, 'kind' | 'entityId' | 'name'> & {
    subtitle?: string;
    /** The subtitle comes from another request: hold its line until it arrives. */
    subtitleLoading?: boolean;
    /** For an app without profile pictures: this icon instead of the initials. */
    icon?: IconSource;
};

/** The picture heads the whole page, as the account does in iOS Settings. */
const PICTURE = 96;

/** An e-mail used as the name wraps after "@", not in the middle of the domain. */
const breakAfterAt = (name: string) => {
    const at = name.indexOf('@');
    if (at < 1) return name;
    return (
        <>
            {name.slice(0, at + 1)}
            <wbr />
            {name.slice(at + 1)}
        </>
    );
};

export const SettingsIdentity = ({
    kind,
    entityId,
    name,
    subtitle,
    subtitleLoading,
    icon,
}: Props) => (
    <div className="dg-settings-identity">
        {icon ? (
            <span className="dg-settings-identity__icon" aria-hidden="true">
                <Icon data={icon} size={PICTURE} />
            </span>
        ) : (
            <Avatar kind={kind} entityId={entityId} name={name} size={PICTURE} />
        )}
        <strong>{breakAfterAt(name)}</strong>
        {subtitle ? <span>{subtitle}</span> : null}
        {!subtitle && subtitleLoading ? (
            <Skeleton className="dg-settings-identity__subtitle-skeleton" />
        ) : null}
    </div>
);
