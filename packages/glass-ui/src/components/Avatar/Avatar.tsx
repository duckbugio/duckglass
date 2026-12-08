import {type CSSProperties, type FC, type ReactNode, createContext, useContext} from 'react';
import {getAvatarStyleByInitials, getInitials} from '../../lib/avatar/getInitials';
import {Icon} from '../../core';
import type {IconSource} from '../../lib/icons';

/** The store a stored picture is looked up in (`users` by default); the app names its own. */
export type AvatarKind = string;

/**
 * Looks up a stored picture by entity: a hook the app supplies through `AvatarImageProvider`
 * (its data layer, cache and fallback pictures). Without one, `entityId` is ignored.
 */
export type UseAvatarImage = (kind: AvatarKind, entityId: string) => string | undefined;

const AvatarImageContext = createContext<UseAvatarImage | null>(null);

/** Supplies the hook that resolves `entityId` avatars to pictures. */
export const AvatarImageProvider = AvatarImageContext.Provider;

export type AvatarProps = {
    name: string;
    /** A picture URL; it wins over the stored picture of `entityId`. */
    src?: string;
    /** Looked up through `AvatarImageProvider` when there is no `src`. */
    entityId?: string;
    /**
     * Glyph for an entity that has no stored picture at all — it replaces the
     * initials and, unlike them, stays readable when the name is a sentence.
     */
    icon?: IconSource;
    kind?: AvatarKind;
    size?: number;
    style?: CSSProperties;
    className?: string;
};

const avatarContent = (
    size: number,
    initials: string,
    src?: string,
    icon?: IconSource,
): ReactNode => {
    if (src)
        return (
            <img
                src={src}
                alt=""
                style={{width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%'}}
            />
        );
    if (icon) return <Icon data={icon} size={Math.round(size * 0.55)} />;
    return initials;
};

const AvatarView: FC<AvatarProps> = ({name, size = 24, style, className, src, icon}) => {
    const initials = getInitials(name, 2);
    const palette = getAvatarStyleByInitials(initials);

    const computed: CSSProperties = {
        width: size,
        height: size,
        borderRadius: '50%',
        background: palette.background,
        color: palette.color,
        boxShadow: 'inset 0 0 0 1px var(--dg-line-generic)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.max(9, Math.round(size * 0.42)),
        fontWeight: 600,
        lineHeight: 1,
        flexShrink: 0,
        userSelect: 'none',
        ...style,
    };

    return (
        <span className={className} style={computed} aria-label={name} data-ui-avatar>
            {avatarContent(size, initials, src, icon)}
        </span>
    );
};

const StoredAvatar = ({
    useImage,
    ...props
}: AvatarProps & {entityId: string; useImage: UseAvatarImage}) => {
    const image = useImage(props.kind ?? 'users', props.entityId);
    return <AvatarView {...props} src={props.src ?? image} />;
};

export const Avatar = (props: AvatarProps) => {
    const useImage = useContext(AvatarImageContext);
    // An entity drawn from a glyph has nothing stored to look up.
    return props.entityId && !props.icon && useImage ? (
        <StoredAvatar {...props} entityId={props.entityId} useImage={useImage} />
    ) : (
        <AvatarView {...props} />
    );
};
