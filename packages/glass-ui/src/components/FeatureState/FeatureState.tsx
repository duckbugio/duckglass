import type {ReactNode} from 'react';
import {Loader} from '../../core';

import './FeatureState.scss';

export type FeatureStateTone = 'neutral' | 'progress' | 'danger';

/**
 * Where a feature's result would be, the state it is in instead: turned off, being
 * prepared, or failed. One icon, one title, one sentence, and one action, or a pair: the
 * primary action and its alternative, side by side. Never a list of actions.
 * Not an empty list (`EmptyState`) and not a failed page request (`DataFetchError`).
 */
export function FeatureState({
    icon,
    title,
    description,
    action,
    tone = 'neutral',
}: {
    icon: ReactNode;
    title: string;
    description?: string;
    /** One `Button`, or a fragment of two: the primary first, then its alternative. */
    action?: ReactNode;
    tone?: FeatureStateTone;
}) {
    return (
        <section
            className="dg-feature-state"
            data-tone={tone}
            role={tone === 'danger' ? 'alert' : 'status'}
            aria-busy={tone === 'progress' || undefined}
        >
            <span className="dg-feature-state__icon" aria-hidden="true">
                {tone === 'progress' ? <Loader size="s" /> : icon}
            </span>
            <div className="dg-feature-state__text">
                <h3 className="dg-feature-state__title">{title}</h3>
                {description ? (
                    <p className="dg-feature-state__description">{description}</p>
                ) : null}
            </div>
            {action ? <div className="dg-feature-state__action">{action}</div> : null}
        </section>
    );
}
