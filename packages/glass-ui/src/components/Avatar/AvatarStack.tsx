import {type FC} from 'react';
import {Tooltip} from '../../core';
import type {IconSource} from '../../lib/icons';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Avatar, type AvatarKind} from './Avatar';

export type AvatarStackItem = {
    id: string;
    name: string;
    /** Avatar store the picture is kept in; people are the default. */
    kind?: AvatarKind;
    /** Glyph for an entity with no stored picture; skips the lookup entirely. */
    icon?: IconSource;
};

type Props = {
    items: AvatarStackItem[];
    size?: number;
    max?: number;
    wrap?: boolean;
};

export const AvatarStack: FC<Props> = ({items, size = 22, max = 3, wrap = false}) => {
    if (items.length === 0) return null;
    const visible = items.slice(0, max);
    const overflow = items.length - visible.length;
    const overlap = Math.round(size * 0.32);

    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                flexWrap: wrap ? 'wrap' : undefined,
                rowGap: wrap ? 4 : undefined,
                minWidth: wrap ? 0 : undefined,
                // Offset the leading negative margin on every wrapped line.
                paddingInlineStart: wrap ? overlap : undefined,
            }}
        >
            {visible.map((it, i) => (
                <span
                    key={it.id}
                    style={{
                        marginInlineStart: wrap || i > 0 ? -overlap : 0,
                        boxShadow: '0 0 0 2px var(--dg-base-background)',
                        borderRadius: '50%',
                        display: 'inline-flex',
                    }}
                >
                    <Tooltip content={it.name} openDelay={TOOLTIP_OPEN_DELAY}>
                        <Avatar
                            entityId={it.id}
                            kind={it.kind}
                            icon={it.icon}
                            name={it.name}
                            size={size}
                        />
                    </Tooltip>
                </span>
            ))}
            {overflow > 0 && (
                <Tooltip
                    content={items
                        .slice(max)
                        .map((it) => it.name)
                        .join(', ')}
                    openDelay={TOOLTIP_OPEN_DELAY}
                >
                    <span
                        style={{
                            marginInlineStart: -overlap,
                            boxShadow: '0 0 0 2px var(--dg-base-background)',
                            borderRadius: '50%',
                            width: size,
                            height: size,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background:
                                'color-mix(in sRGB, var(--dg-base-misc-heavy) 16%, var(--dg-base-background))',
                            color: 'var(--dg-text-primary)',
                            fontSize: Math.max(9, Math.round(size * 0.42)),
                            fontWeight: 600,
                        }}
                    >
                        +{overflow}
                    </span>
                </Tooltip>
            )}
        </span>
    );
};
