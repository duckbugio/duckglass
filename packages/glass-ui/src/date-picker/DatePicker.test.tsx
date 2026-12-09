import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createIntl, intl} from '@duckbugio/glass-intl';
import {dateTime} from '@duckbugio/glass-intl/date';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const native = vi.hoisted(() => ({
    getCapabilities: vi.fn(),
    pickDate: vi.fn(),
    tauri: false,
}));
vi.mock('@duckbugio/glass-native', () => ({
    getCapabilities: native.getCapabilities,
    pickDate: native.pickDate,
}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => native.tauri}));

const {DatePicker} = await import('./index');

const input = () => document.querySelector('input[type="date"]');

beforeEach(() => {
    native.tauri = false;
    native.getCapabilities.mockResolvedValue({datePicker: true});
    createIntl({languages: ['en', 'ru'], fallback: 'en'});
});
afterEach(() => {
    vi.clearAllMocks();
    act(() => intl.setLanguage('en'));
});

describe('DatePicker', () => {
    it('takes its name from aria-label before the placeholder', () => {
        render(<DatePicker aria-label="Due date" placeholder="Pick a day" />);
        expect(input()).toHaveAttribute('aria-label', 'Due date');
    });

    it('takes aria-labelledby', () => {
        render(<DatePicker aria-labelledby="due" placeholder="Pick a day" />);
        expect(input()).toHaveAttribute('aria-labelledby', 'due');
        expect(input()).not.toHaveAttribute('aria-label');
    });

    it('falls back to the placeholder', () => {
        render(<DatePicker placeholder="Pick a day" />);
        expect(input()).toHaveAttribute('aria-label', 'Pick a day');
    });

    it("shows the day in the app's language, not the browser's, and follows a switch", () => {
        const {container} = render(<DatePicker value={dateTime('2026-12-01')} />);
        const text = () => container.querySelector('.dg-date-picker__text')?.textContent;
        expect(text()).toBe('Dec 1, 2026');
        expect(input()).toHaveAttribute('lang', 'en');
        expect(input()).toHaveValue('2026-12-01');
        act(() => intl.setLanguage('ru'));
        expect(text()).toBe('1 дек. 2026 г.');
        expect(input()).toHaveAttribute('lang', 'ru');
    });

    it('opens the system date picker in the app locale in a native shell', async () => {
        native.tauri = true;
        act(() => intl.setLanguage('ru'));
        native.pickDate.mockResolvedValueOnce({type: 'picked', value: '2026-12-03'});
        const onUpdate = vi.fn();
        render(<DatePicker aria-label="Срок" value={dateTime('2026-12-01')} onUpdate={onUpdate} />);
        const field = await screen.findByRole('button', {name: 'Срок'});
        expect(field).toHaveAccessibleDescription('1 дек. 2026 г.');
        expect(input()).toBeNull();
        fireEvent.click(field);
        await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1));
        expect(native.pickDate).toHaveBeenCalledWith(
            expect.objectContaining({
                value: '2026-12-01',
                locale: 'ru',
                label: 'Срок',
                clearTitle: 'Очистить',
                anchor: expect.objectContaining({width: expect.any(Number)}),
            }),
            document,
        );
        expect(onUpdate.mock.calls[0][0].format('YYYY-MM-DD')).toBe('2026-12-03');
    });

    it('empties the field when cleared and keeps it when the picker is dismissed', async () => {
        native.tauri = true;
        const onUpdate = vi.fn();
        render(<DatePicker placeholder="Pick a day" onUpdate={onUpdate} hasClear />);
        const field = await screen.findByRole('button', {name: 'Pick a day'});
        native.pickDate.mockResolvedValueOnce({type: 'cancelled'});
        fireEvent.click(field);
        await waitFor(() => expect(native.pickDate).toHaveBeenCalledTimes(1));
        // An empty field has nothing to clear.
        expect(native.pickDate.mock.calls[0][0]).toMatchObject({
            value: null,
            clearTitle: undefined,
        });
        expect(onUpdate).not.toHaveBeenCalled();
        native.pickDate.mockResolvedValueOnce({type: 'cleared'});
        fireEvent.click(field);
        await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(null));
    });
});
