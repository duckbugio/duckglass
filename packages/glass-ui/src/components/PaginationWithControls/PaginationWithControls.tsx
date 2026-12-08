import {Button, Text as GravityText, Pagination, Select} from '../../core';
import {ChevronLeft, ChevronRight} from '../../lib/icons';
import {t} from '../../intl';
import './PaginationWithControls.scss';

interface PaginationWithControlsProps {
    page: number;
    pageSize: number;
    /**
     * Total number of matching rows. Only meaningful when `hasMore` is not
     * supplied — see below.
     */
    total: number;
    /**
     * Present when the caller has NO exact total, only the answer to "is there
     * another page". The component then switches to prev/next-only: no range
     * text, no page numbers, no total anywhere.
     *
     * This is not a styling preference. The log endpoints stopped computing an
     * exact count — a `COUNT(*) OVER ()` over the whole filtered set is what
     * made them time out — and `count` came back as a lower bound. Rendered
     * through the numbered mode, a million-row project read "Showing 51-100 of
     * 101" on page two: a precise, confident, wrong number. Prev/next says
     * exactly what is known.
     */
    hasMore?: boolean;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
    hidePageSizeSelect?: boolean;
    pageSizeOptions?: {
        value: string;
        content: string;
    }[];
}

export const PaginationWithControls = ({
    page,
    pageSize,
    total,
    hasMore,
    onPageChange,
    onPageSizeChange,
    hidePageSizeSelect = false,
    pageSizeOptions = [
        {value: '20', content: t('pagination.pageSize20')},
        {value: '50', content: t('pagination.pageSize50')},
        {value: '100', content: t('pagination.pageSize100')},
    ],
}: PaginationWithControlsProps) => {
    const cursorMode = hasMore !== undefined;

    // Numbered mode hides itself on an empty result. Cursor mode cannot use
    // `total` for that decision, so it asks the only two things it knows:
    // there is no previous page and no next one.
    if (cursorMode ? page <= 1 && !hasMore : total === 0) return null;

    const pageSizeSelect = hidePageSizeSelect ? null : (
        <Select
            value={[pageSize.toString()]}
            onUpdate={(vals) => onPageSizeChange(Number(vals[0]))}
            options={pageSizeOptions}
            size="m"
        />
    );

    if (cursorMode) {
        return (
            <div className="dg-pagination-with-controls dg-pagination-with-controls--cursor">
                <GravityText color="secondary">{t('pagination.page', {page})}</GravityText>

                <div className="dg-pagination-with-controls__cursor-buttons">
                    <Button
                        tone="secondary"
                        size="md"
                        disabled={page <= 1}
                        onClick={() => onPageChange(page - 1)}
                        aria-label={t('pagination.previous')}
                    >
                        <ChevronLeft size={16} />
                    </Button>
                    <Button
                        tone="secondary"
                        size="md"
                        disabled={!hasMore}
                        onClick={() => onPageChange(page + 1)}
                        aria-label={t('pagination.next')}
                    >
                        <ChevronRight size={16} />
                    </Button>
                </div>

                {pageSizeSelect}
            </div>
        );
    }

    return (
        <div className="dg-pagination-with-controls dg-pagination-with-controls--numbered">
            <GravityText color="secondary">
                {t('pagination.range', {
                    from: (page - 1) * pageSize + 1,
                    to: Math.min(page * pageSize, total),
                    total,
                })}
            </GravityText>

            <Pagination
                page={page}
                pageSize={pageSize}
                total={total}
                onUpdate={onPageChange}
                compact={true}
                showInput={false}
            />

            {pageSizeSelect}
        </div>
    );
};
