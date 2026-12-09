import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {useNativeGlassControl} from '../../native/useNativeGlassControl';
import {t} from '../../intl';
import {icons} from '@duckbugio/glass-icons';
import {FilterSelect} from '.';

vi.mock('../../platform/isTauriShell', () => ({isTauriShell: () => true}));
vi.mock('../../lib/useNativeGlassSupport', () => ({
    useNativeGlassSupport: (enabled: boolean) => enabled,
}));
vi.mock('../../native/useNativeGlassControl', () => ({useNativeGlassControl: vi.fn(() => ({}))}));
const configuration = () => {
    const call = vi.mocked(useNativeGlassControl).mock.calls.at(-1);
    if (!call) throw new Error('Native configuration was not registered');
    return call[1];
};
beforeEach(() => vi.clearAllMocks());

describe('native filter choices', () => {
    it('uses the canonical hidden option callbacks for multiple and single selection', async () => {
        const onUpdate = vi.fn();
        const props = {
            icon: icons.circleCheck,
            placeholder: 'Status',
            options: [
                {value: 'open', content: 'Open'},
                {value: 'closed', content: 'Closed'},
            ],
            value: ['open'],
            onUpdate,
        };
        const {rerender} = render(<FilterSelect {...props} multiple />);
        await waitFor(() => expect(configuration().picker?.items).toHaveLength(2));
        const closed = configuration().picker?.items.find((item) => item.title === 'Closed');
        if (!closed) throw new Error('Native Closed option was not registered');
        act(() =>
            configuration().onPickerChange?.({
                surfaceId: 'test',
                itemId: 'action',
                optionId: closed.id,
                selected: true,
            }),
        );
        expect(onUpdate).toHaveBeenLastCalledWith(['open', 'closed']);
        rerender(<FilterSelect {...props} multiple={false} />);
        await waitFor(() => expect(configuration().picker?.multiple).toBe(false));
        act(() =>
            configuration().onPickerChange?.({
                surfaceId: 'test',
                itemId: 'action',
                optionId: closed.id,
                selected: true,
            }),
        );
        expect(onUpdate).toHaveBeenLastCalledWith(['closed']);
    });

    it('opens on placeholder rows while options load and stays closed when disabled', () => {
        const {getByRole, rerender} = render(
            <FilterSelect icon={icons.circleCheck} placeholder="Status" loading />,
        );
        fireEvent.click(getByRole('button', {name: 'Status'}));
        expect(screen.getAllByText(t('common.loading')).length).toBeGreaterThan(0);
        expect(screen.queryByText(t('filters.noOptions'))).toBeNull();
        rerender(<FilterSelect icon={icons.circleCheck} placeholder="Status" disabled />);
        expect(getByRole('button', {name: 'Status'})).toBeDisabled();
        expect(configuration().disabled).toBe(true);
    });
});
