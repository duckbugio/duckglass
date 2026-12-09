import type {ReactNode} from 'react';
import {formatNumber} from '@duckbugio/glass-intl/number';
import './StatusCards.scss';
import {Skeleton} from '../../core';

export type StatusCard = {
    id: string;
    label: string;
    icon: ReactNode;
    /** Colour of the icon; it inherits the label's otherwise. */
    tone?: string;
    /** Absent while the count loads. */
    count?: number;
};

/** Counts above a list; a card narrows the list to what it counts. */
export function StatusCards({
    cards,
    label,
    selected,
    onSelect,
}: {
    cards: StatusCard[];
    label: string;
    selected: string | null;
    onSelect: (id: string) => void;
}) {
    return (
        <div className="dg-status-cards" role="group" aria-label={label}>
            {cards.map(({id, label: text, icon, tone, count}) => (
                <button
                    key={id}
                    type="button"
                    className="dg-status-card"
                    aria-pressed={selected === id}
                    onClick={() => onSelect(id)}
                >
                    <span className="dg-status-card__label">
                        <span
                            className="dg-status-card__icon"
                            style={{color: tone}}
                            aria-hidden="true"
                        >
                            {icon}
                        </span>
                        {text}
                    </span>
                    {count === undefined ? (
                        <Skeleton className="dg-status-card__skeleton" />
                    ) : (
                        <strong className="dg-status-card__count">{formatNumber(count)}</strong>
                    )}
                </button>
            ))}
        </div>
    );
}
