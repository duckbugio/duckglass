import {describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {t as tt} from '../../intl';

import {DataFetchError} from './DataFetchError';

describe('DataFetchError', () => {
    it.each([false, true])('keeps retry accessible with fill=%s', (fill) => {
        const retry = vi.fn();
        render(<DataFetchError fill={fill} errorMessage="Unavailable" onRetry={retry} />);
        expect(screen.getByRole('alert')).toHaveClass('dg-empty-state');
        fireEvent.click(screen.getByRole('button', {name: tt('common.retry')}));
        expect(retry).toHaveBeenCalledOnce();
    });
    it('never shows the server text, only what failed and what to do', () => {
        render(<DataFetchError errorMessage="Unauthorized" />);
        expect(screen.getByText(tt('errors.dataFetch.generic'))).toBeInTheDocument();
        expect(screen.queryByText(/Unauthorized/)).toBeNull();
    });

    it('heads the state with what failed when the screen names it', () => {
        render(<DataFetchError title="Invoices could not be loaded" />);
        expect(screen.getByText('Invoices could not be loaded')).toBeInTheDocument();
        expect(screen.queryByText(tt('common.error'))).toBeNull();
    });

    it('does not render retry button when onRetry is not provided', () => {
        render(<DataFetchError errorMessage="boom" />);
        expect(screen.queryByRole('button', {name: tt('common.retry')})).toBeNull();
    });

    it('renders retry button when onRetry provided', () => {
        const onRetry = vi.fn();
        render(
            <DataFetchError errorMessage="boom" onRetry={onRetry} retryText="Retry once more" />,
        );
        expect(screen.getByRole('button', {name: 'Retry once more'})).toBeInTheDocument();
    });
});
