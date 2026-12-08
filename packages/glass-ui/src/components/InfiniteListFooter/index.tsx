import {Button, type ButtonProps} from '../../core/Button';
import {Loader} from '../../core';
import {useEffect, useRef} from 'react';
import {t} from '../../intl';
import './InfiniteListFooter.scss';

type Props = {
    count: number;
    hasMore: boolean;
    fetching: boolean;
    loadMoreError: boolean;
    loadMore: () => void;
    autoLoad?: boolean;
};

export const ListPaginationLoading = () => (
    <div className="dg-infinite-list-footer" role="status">
        <span className="dg-infinite-list-footer__spinner" aria-hidden="true">
            <Loader size="s" />
        </span>
        {t('common.loadingEllipsis')}
    </div>
);

export const ListPaginationButton = ({loading, ...props}: ButtonProps) =>
    loading ? <ListPaginationLoading /> : <Button {...props} />;

export const InfiniteListFooter = ({
    count,
    hasMore,
    fetching,
    loadMoreError,
    loadMore,
    autoLoad = true,
}: Props) => {
    const sentinel = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!autoLoad || !hasMore || fetching || loadMoreError || !sentinel.current)
            return undefined;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) loadMore();
            },
            {rootMargin: '160px'},
        );
        observer.observe(sentinel.current);
        return () => observer.disconnect();
    }, [autoLoad, count, hasMore, fetching, loadMoreError, loadMore]);
    if (!count || !hasMore) return null;
    if (fetching) return <ListPaginationLoading />;
    return (
        <div ref={sentinel} className="dg-infinite-list-footer">
            <Button size="sm" onClick={loadMore}>
                {t(loadMoreError ? 'common.retry' : 'kanban.loadMore')}
            </Button>
        </div>
    );
};
