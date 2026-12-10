import type {ReactNode} from 'react';
import {Card, Icon, Progress, Skeleton, Text, type TextColor} from '../../core';
import type {IconSource} from '../../lib/icons';
import './SummaryCard.scss';

export type SummaryTone = 'secondary' | 'success' | 'warning' | 'danger';

/**
 * One fact under the figure: what is paid, what is overdue. With a `value` it is a row, its name
 * at the start and its figure at the end, below a hairline, as a grouped list's row reads.
 */
export type SummaryLine = {
    id: string;
    text: ReactNode;
    /** The row's figure, at the end ("7 500 ₽"). */
    value?: ReactNode;
    /** `secondary` by default; `success` for "all paid", `danger` for an overdue part. */
    tone?: SummaryTone;
    icon?: IconSource;
};

export type SummaryCardProps = {
    /** What the figure is: "Left to receive in December". */
    title: ReactNode;
    /** The one key figure, already formatted ("12 000 ₽"); `undefined` while it loads. */
    value: ReactNode | undefined;
    /** The done share of the whole, 0 to 100, with its name for assistive technology. */
    progress?: {
        value: number;
        label: string;
        tone?: 'success' | 'warning' | 'danger';
        /** Under the bar at its start: the done part ("Received 11 400 ₽"). */
        start?: ReactNode;
        /** Under the bar at its end: the whole ("of 29 680 ₽"). */
        end?: ReactNode;
    };
    lines?: readonly SummaryLine[];
};

const TONE: Record<SummaryTone, TextColor> = {
    secondary: 'secondary',
    success: 'success',
    warning: 'warning',
    danger: 'danger',
};

/**
 * The money or the count of a list at a glance, above the list: a name, one figure, the done
 * share and a few short facts. One per page, never a list inside it.
 */
export function SummaryCard({title, value, progress, lines = []}: SummaryCardProps) {
    const facts = lines.filter((line) => line.value === undefined);
    const rows = lines.filter((line) => line.value !== undefined);
    return (
        <Card view="raised" className="dg-summary-card" role="group">
            <Text color="secondary" className="dg-summary-card__title">
                {title}
            </Text>
            <Text variant="header-2" className="dg-summary-card__value">
                {value === undefined ? <Skeleton className="dg-summary-card__skeleton" /> : value}
            </Text>
            {progress ? (
                <Progress
                    value={Math.max(0, Math.min(100, progress.value))}
                    theme={progress.tone ?? 'success'}
                    aria-label={progress.label}
                />
            ) : null}
            {progress?.start !== undefined || progress?.end !== undefined ? (
                <Text color="secondary" className="dg-summary-card__scale">
                    <span>{progress.start}</span>
                    <span>{progress.end}</span>
                </Text>
            ) : null}
            {facts.map((line) => (
                <Text
                    key={line.id}
                    color={TONE[line.tone ?? 'secondary']}
                    className="dg-summary-card__line"
                >
                    {line.icon ? <Icon data={line.icon} size={16} /> : null}
                    <span>{line.text}</span>
                </Text>
            ))}
            {rows.length ? (
                <div className="dg-summary-card__rows">
                    {rows.map((line) => (
                        <div key={line.id} className="dg-summary-card__row">
                            {line.icon ? (
                                <Text color={TONE[line.tone ?? 'secondary']}>
                                    <Icon data={line.icon} size={18} />
                                </Text>
                            ) : null}
                            <Text className="dg-summary-card__row-name">{line.text}</Text>
                            <Text
                                color={line.tone ? TONE[line.tone] : 'primary'}
                                className="dg-summary-card__row-value"
                            >
                                {line.value}
                            </Text>
                        </div>
                    ))}
                </div>
            ) : null}
        </Card>
    );
}
