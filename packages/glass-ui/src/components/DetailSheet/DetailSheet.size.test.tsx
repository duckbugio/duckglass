import {cleanup, fireEvent, render, waitFor} from '@testing-library/react';
import {afterEach, expect, it} from 'vitest';
import {DetailSheet} from './DetailSheet';

afterEach(cleanup);

// settings and action sheets are a compact centred card on a wide window; content
// sheets keep the page's width.
it('draws a compact sheet as a centred card over a dimmed backdrop', async () => {
    render(
        <DetailSheet open size="compact" title="Настройки" onClose={() => undefined}>
            форма
        </DetailSheet>,
    );
    await waitFor(() => expect(document.querySelector('.dg-detail-sheet--compact')).not.toBeNull());
});

it('keeps a content sheet wide by default', async () => {
    render(
        <DetailSheet open title="Запуск" onClose={() => undefined}>
            лог
        </DetailSheet>,
    );
    await waitFor(() => expect(document.querySelector('.dg-drawer-backdrop')).not.toBeNull());
    expect(document.querySelector('.dg-detail-sheet--compact')).toBeNull();
    // The compact card is drawn by the backdrop's rule over it (core.scss).
});

it('marks the layer only while its own body is scrolled under the header', async () => {
    render(
        <DetailSheet open title="Аккаунт" onClose={() => undefined}>
            <div data-testid="inner">список</div>
        </DetailSheet>,
    );
    const body = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('.dg-detail-sheet__body');
        if (!found) throw new Error('no body');
        return found;
    });
    const layer = body.closest('.dg-detail-sheet');
    body.scrollTop = 40;
    fireEvent.scroll(body);
    expect(layer).toHaveAttribute('data-under-header');
    body.scrollTop = 0;
    fireEvent.scroll(body);
    expect(layer).not.toHaveAttribute('data-under-header');
});
