import type {ReactNode} from 'react';
import {Icon, Skeleton} from '../../core';
import {t} from '../../intl';
import {FileText} from '../../lib/icons';
import {useEmptyStateIcon} from './emptyStateIconContext';
import './EmptyState.scss';

type EmptyStateProps = {
    title: string;
    description?: string;
    illustration?: ReactNode;
    actions?: ReactNode;
    className?: string;
    size?: 'regular' | 'large';
    fill?: boolean;
    loading?: boolean;
    role?: 'alert' | 'status';
};

const StateText = ({text, loading}: {text: string; loading?: boolean}) =>
    loading ? (
        <span className="dg-empty-state__pending-text">
            <span className="dg-empty-state__pending-measure">{text}</span>
            <Skeleton />
        </span>
    ) : (
        text
    );

const EmptyStateContent = ({
    title,
    description,
    illustration,
    actions,
    loading,
}: Pick<EmptyStateProps, 'title' | 'description' | 'illustration' | 'actions' | 'loading'>) => {
    const sectionIcon = useEmptyStateIcon();
    return (
        <>
            <div className="dg-empty-state__illustration">
                {sectionIcon ?? illustration ?? <Icon data={FileText} size={48} />}
            </div>
            <div className="dg-empty-state__message" aria-hidden={loading}>
                <h2 className="dg-empty-state__title">
                    <StateText text={title} loading={loading} />
                </h2>
                {description ? (
                    <p className="dg-empty-state__description">
                        <StateText text={description} loading={loading} />
                    </p>
                ) : null}
            </div>
            {actions && !loading ? <div className="dg-empty-state__actions">{actions}</div> : null}
        </>
    );
};

export const EmptyState = ({
    title,
    description,
    illustration,
    actions,
    className,
    size = 'regular',
    fill = false,
    loading = false,
    role,
}: EmptyStateProps) => {
    const classes = [
        'dg-empty-state',
        fill ? 'dg-empty-state--fill' : '',
        loading ? 'dg-empty-state--loading' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ');
    const content = (
        <EmptyStateContent
            title={title}
            description={description}
            illustration={illustration}
            actions={actions}
            loading={loading}
        />
    );
    return (
        <section
            className={classes}
            data-size={fill ? 'regular' : size}
            role={role}
            aria-busy={loading}
            aria-label={loading ? t('common.loading') : undefined}
        >
            {content}
        </section>
    );
};
