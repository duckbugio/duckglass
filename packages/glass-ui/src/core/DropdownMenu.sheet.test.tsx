import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react';
import {createPortal} from 'react-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {t} from '../intl';
import {NativeGlassScrollContext} from '../native/NativeGlassScrollContent';
import type {RefObject} from 'react';
import {DropdownMenu, type PrepareDropdownMenuGesture} from './DropdownMenu';

const native = vi.hoisted(() => ({sheets: true, presentSheet: vi.fn(), prepare: vi.fn()}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => true}));
vi.mock('../lib/useNativeGlassSupport', () => ({useNativeGlassSupport: () => false}));
vi.mock('../native/useNativeGlassControl', () => ({useNativeGlassControl: vi.fn(() => ({}))}));
vi.mock('@duckbugio/glass-native', async (original) => ({
    ...(await original<object>()),
    getCapabilities: () => Promise.resolve({available: true, sheets: native.sheets}),
    presentSheet: native.presentSheet,
    prepareMenuGesture: native.prepare,
}));

const rename = vi.fn();
const remove = vi.fn();
const Row = ({menuGestureRef}: {menuGestureRef?: RefObject<PrepareDropdownMenuGesture | null>}) => (
    <NativeGlassScrollContext value>
        <DropdownMenu
            menuGestureRef={menuGestureRef}
            items={[
                {text: 'Rename', action: rename},
                {type: 'separator'},
                {text: 'Delete', action: remove, theme: 'danger'},
            ]}
            renderSwitcher={(props) => (
                <button type="button" {...props}>
                    Actions
                </button>
            )}
        />
    </NativeGlassScrollContext>
);
const flush = () => act(async () => undefined);

beforeEach(() => {
    native.sheets = true;
    native.presentSheet.mockReset();
    native.prepare.mockReset();
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

it("opens a row's menu as a system sheet anchored to its switcher and runs the choice", async () => {
    native.presentSheet.mockResolvedValue('1');
    render(<Row />);
    await flush();
    fireEvent.click(screen.getByRole('button', {name: 'Actions'}));
    await flush();
    expect(native.presentSheet).toHaveBeenCalledWith(
        expect.objectContaining({
            // The system menu at its button, with icons and groups, on every width.
            style: 'menu',
            cancelTitle: t('common.cancel'),
            actions: [
                // The separator before Delete starts a second group: a section natively.
                expect.objectContaining({id: '0', title: 'Rename', destructive: false, group: 0}),
                expect.objectContaining({id: '1', title: 'Delete', destructive: true, group: 1}),
            ],
        }),
        document,
    );
    expect(native.presentSheet.mock.lastCall?.[0].anchor).toMatchObject({
        x: expect.any(Number),
        width: expect.any(Number),
    });
    expect(remove).toHaveBeenCalledOnce();
    expect(rename).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
});

it('keeps the web menu where the shell has no system sheets', async () => {
    native.sheets = false;
    render(<Row />);
    await flush();
    fireEvent.click(screen.getByRole('button', {name: 'Actions'}));
    await flush();
    expect(native.presentSheet).not.toHaveBeenCalled();
    expect(screen.getByText('Rename')).toBeTruthy();
});

it('arms a UIKit gesture with the row bounds and runs the same actions as the switcher', async () => {
    native.presentSheet.mockResolvedValue(null);
    const cancel = vi.fn();
    native.prepare.mockReturnValue(cancel);
    const menuGestureRef = {current: null as PrepareDropdownMenuGesture | null};
    const {container} = render(<Row menuGestureRef={menuGestureRef} />);
    await flush();

    const rowRect = {x: 0, y: 510, width: 402, height: 68};
    expect(menuGestureRef.current?.(rowRect, container)).toBe(cancel);
    expect(native.prepare).toHaveBeenCalledWith(
        expect.objectContaining({
            style: 'menu',
            anchor: rowRect,
            actions: [
                expect.objectContaining({id: '0', title: 'Rename'}),
                expect.objectContaining({id: '1', title: 'Delete', destructive: true}),
            ],
        }),
        expect.any(Function),
        document,
        container,
    );
    expect(native.presentSheet).not.toHaveBeenCalled();
    native.prepare.mock.lastCall?.[1]('0');
    expect(rename).toHaveBeenCalledOnce();
    expect(remove).not.toHaveBeenCalled();

    const controlRect = {x: 320, y: 600, width: 32, height: 32};
    const anchor = container.querySelector('.dg-dropdown') as HTMLElement;
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect(controlRect));
    fireEvent.keyDown(screen.getByRole('button', {name: 'Actions'}), {key: 'Enter'});
    await flush();
    expect(native.presentSheet.mock.lastCall?.[0].anchor).toMatchObject(controlRect);
});

it('falls back to the web menu when the sheet cannot be presented', async () => {
    native.presentSheet.mockRejectedValue(new Error('busy'));
    render(<Row />);
    await flush();
    fireEvent.click(screen.getByRole('button', {name: 'Actions'}));
    await flush();
    expect(screen.getByText('Delete')).toBeTruthy();
});

it('routes a child-document switcher and row gesture to their native presentation owner', async () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const owner = frame.contentDocument;
    if (!owner) throw new Error('Missing child document');
    native.presentSheet.mockResolvedValue(null);
    native.prepare.mockReturnValue(() => undefined);
    const menuGestureRef = {current: null as PrepareDropdownMenuGesture | null};
    const view = render(createPortal(<Row menuGestureRef={menuGestureRef} />, owner.body));
    await flush();
    fireEvent.click(within(owner.body).getByRole('button', {name: 'Actions'}));
    await flush();
    expect(native.presentSheet.mock.lastCall?.[1]).toBe(owner);
    menuGestureRef.current?.({x: 10, y: 20, width: 80, height: 40});
    expect(native.prepare.mock.lastCall?.[2]).toBe(owner);
    view.unmount();
    frame.remove();
});
