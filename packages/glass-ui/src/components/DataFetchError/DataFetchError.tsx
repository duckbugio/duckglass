import {Button} from '../../core';
import {type FC} from 'react';
import {t} from '../../intl';
import {EmptyState} from '../EmptyState';
import './DataFetchError.scss';

interface DataFetchErrorProps {
    /**
     * The technical reason ("Unauthorized", a server's text). Never shown: the person reads
     * what failed and what to do (H4, D-110). Callers may still pass it; it stays in their
     * own error handling and logs.
     */
    errorMessage?: string;
    /** What failed, in the interface's words ("Could not load the list"); a generic line otherwise. */
    description?: string;
    onRetry?: () => void;
    retryText?: string;
    fill?: boolean;
}

export const DataFetchError: FC<DataFetchErrorProps> = ({
    description,
    onRetry,
    retryText,
    fill = false,
}) => {
    const action = onRetry ? (
        <Button tone="secondary" size="md" onClick={onRetry}>
            {retryText ?? t('common.retry')}
        </Button>
    ) : null;
    return (
        <EmptyState
            fill={fill}
            className={fill ? undefined : 'dg-data-fetch-error--inline'}
            role="alert"
            title={t('common.error')}
            description={description ?? t('errors.dataFetch.generic')}
            actions={action}
        />
    );
};
