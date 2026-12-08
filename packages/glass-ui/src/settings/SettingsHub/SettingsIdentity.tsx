import {Avatar, type AvatarProps} from '../../components/Avatar';
import {Skeleton} from '../../core';
import './SettingsHub.scss';

type Props = Pick<AvatarProps, 'kind' | 'entityId' | 'name'> & {
    subtitle?: string;
    /** The subtitle comes from another request: hold its line until it arrives. */
    subtitleLoading?: boolean;
};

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

export const SettingsIdentity = ({kind, entityId, name, subtitle, subtitleLoading}: Props) => (
    <div className="dg-settings-identity">
        <Avatar kind={kind} entityId={entityId} name={name} size={64} />
        <strong>{breakAfterAt(name)}</strong>
        {subtitle ? <span>{subtitle}</span> : null}
        {!subtitle && subtitleLoading ? (
            <Skeleton className="dg-settings-identity__subtitle-skeleton" />
        ) : null}
    </div>
);
