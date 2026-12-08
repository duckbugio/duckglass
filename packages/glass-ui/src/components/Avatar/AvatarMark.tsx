import type {ReactNode} from 'react';
import {CircleExclamation, Lock, TriangleExclamation} from '../../lib/icons';
import {Icon, Tooltip} from '../../core';
import {TOOLTIP_OPEN_DELAY} from '../../lib/tooltipDelay';
import {Avatar, type AvatarProps} from './Avatar';
import './AvatarMark.scss';

/**
 * How the work of the person in charge stands, as the one rule of the avatar's corner (build
 * 1362): nothing to see (done, canceled, waiting, on track) has no badge; running is a small
 * pulse; a decision or a warning is a yellow ⚠; an error is a red !. `locked`: the feature is
 * not in the plan: the avatar dims and a lock stands on its corner.
 */
export type AvatarMarkState = 'quiet' | 'running' | 'attention' | 'error' | 'locked';

const GLYPHS = {
    attention: {icon: TriangleExclamation, color: 'var(--dg-text-warning)'},
    error: {icon: CircleExclamation, color: 'var(--dg-text-danger)'},
    locked: {icon: Lock, color: 'var(--dg-text-secondary)'},
} as const;

/** The glyph's size on an avatar of `size`. */
const glyphSize = (size: number) => (size >= 40 ? 16 : 14);

/** What stands on the corner for a state: nothing, the pulse, or the state's glyph. */
function markBadge(state: AvatarMarkState, size: number): ReactNode {
    if (state === 'quiet') return null;
    if (state === 'running') return <span className="dg-avatar-mark__pulse" />;
    return <Icon data={GLYPHS[state].icon} size={glyphSize(size)} />;
}

/** The corner's disc, with the state's words as its tooltip when there are any. */
function MarkCorner({
    label,
    color,
    children,
}: {
    label?: string;
    color?: string;
    children: ReactNode;
}) {
    const corner = (
        <span className="dg-avatar-mark__state" style={{color}} aria-hidden>
            {children}
        </span>
    );
    return label ? (
        <Tooltip content={label} openDelay={TOOLTIP_OPEN_DELAY}>
            {corner}
        </Tooltip>
    ) : (
        corner
    );
}

/**
 * The leading slot of a row of work (entity-row-and-menu): the avatar of who is in charge,
 * with how the work stands on its lower corner by `AvatarMarkState`. `label` names the state
 * (the tooltip and what a screen reader says); a quiet state says it only to a screen reader.
 */
export function AvatarMark({
    state,
    label,
    size = 32,
    ...avatar
}: AvatarProps & {state: AvatarMarkState; label?: string}) {
    const glyph = state === 'quiet' || state === 'running' ? null : GLYPHS[state];
    const badge = markBadge(state, size);
    return (
        <span
            className="dg-avatar-mark"
            data-state={state}
            style={{width: size, height: size}}
            role={label ? 'img' : undefined}
            aria-label={label}
        >
            <Avatar {...avatar} size={size} />
            {badge ? (
                <MarkCorner label={label} color={glyph?.color}>
                    {badge}
                </MarkCorner>
            ) : null}
        </span>
    );
}
