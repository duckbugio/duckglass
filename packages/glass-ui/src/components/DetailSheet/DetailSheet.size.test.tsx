import {cleanup, render, waitFor} from '@testing-library/react';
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
