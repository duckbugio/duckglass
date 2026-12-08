import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {PaginationWithControls} from './PaginationWithControls';

const noop = () => {};

describe('PaginationWithControls', () => {
    describe('numbered mode (an exact total is known)', () => {
        it('prints the range and the total', () => {
            render(
                <PaginationWithControls
                    page={2}
                    pageSize={50}
                    total={137}
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(screen.getByText('Showing 51-100 of 137')).toBeInTheDocument();
        });

        it('renders nothing when there is nothing to page through', () => {
            const {container} = render(
                <PaginationWithControls
                    page={1}
                    pageSize={50}
                    total={0}
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(container).toBeEmptyDOMElement();
        });
    });

    describe('cursor mode (only "is there another page" is known)', () => {
        // The whole point of the mode: /v1/logs returns a lower bound for
        // count, so a million-log project would otherwise read
        // "Showing 51-100 of 101" on page two — precise, confident and wrong.
        it('shows no range text and no total', () => {
            render(
                <PaginationWithControls
                    page={2}
                    pageSize={50}
                    total={101}
                    hasMore
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
            expect(screen.queryByText(/101/)).not.toBeInTheDocument();
            expect(screen.getByText('Page 2')).toBeInTheDocument();
        });

        it('disables Previous on the first page and Next on the last', () => {
            const {rerender} = render(
                <PaginationWithControls
                    page={1}
                    pageSize={50}
                    total={0}
                    hasMore
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(screen.getByRole('button', {name: 'Previous page'})).toBeDisabled();
            expect(screen.getByRole('button', {name: 'Next page'})).toBeEnabled();

            rerender(
                <PaginationWithControls
                    page={3}
                    pageSize={50}
                    total={0}
                    hasMore={false}
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(screen.getByRole('button', {name: 'Previous page'})).toBeEnabled();
            expect(screen.getByRole('button', {name: 'Next page'})).toBeDisabled();
        });

        it('steps one page at a time', () => {
            const onPageChange = vi.fn();
            render(
                <PaginationWithControls
                    page={4}
                    pageSize={50}
                    total={0}
                    hasMore
                    onPageChange={onPageChange}
                    onPageSizeChange={noop}
                />,
            );
            fireEvent.click(screen.getByRole('button', {name: 'Next page'}));
            expect(onPageChange).toHaveBeenLastCalledWith(5);
            fireEvent.click(screen.getByRole('button', {name: 'Previous page'}));
            expect(onPageChange).toHaveBeenLastCalledWith(3);
        });

        // total=0 must not be read as "empty" here: in cursor mode it carries
        // no information at all, and the single-page case is the one where
        // reading it that way would hide a page that has rows on it.
        it('hides itself only when there is neither a previous nor a next page', () => {
            const {container, rerender} = render(
                <PaginationWithControls
                    page={1}
                    pageSize={50}
                    total={0}
                    hasMore={false}
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(container).toBeEmptyDOMElement();

            rerender(
                <PaginationWithControls
                    page={2}
                    pageSize={50}
                    total={0}
                    hasMore={false}
                    onPageChange={noop}
                    onPageSizeChange={noop}
                />,
            );
            expect(screen.getByText('Page 2')).toBeInTheDocument();
        });
    });
});
