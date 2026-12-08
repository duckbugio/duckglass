import {StrictMode} from 'react';
import {act, cleanup, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {setLiquidGlass} from '../appearance/index';
import {NativeGlassScrollContext} from '../native/NativeGlassScrollContent';
import {useNativeGlassControl} from '../native/useNativeGlassControl';
import {DropdownMenu} from './DropdownMenu';
import {isElement} from '../lib/dom/guards';

const support = vi.hoisted(() => ({enabled: false, native: false}));
vi.mock('../platform/isTauriShell', () => ({isTauriShell: () => support.native}));
vi.mock('../lib/useNativeGlassSupport', () => ({
    useNativeGlassSupport: (enabled: boolean) => enabled && support.enabled,
}));
vi.mock('../native/useNativeGlassControl', () => ({useNativeGlassControl: vi.fn(() => ({}))}));
const observers: Observer[] = [];
class Observer implements MutationObserver {
    readonly targets = new Set<Node>();
    readonly disconnect = vi.fn(() => this.targets.clear());
    private readonly callback: MutationCallback;
    constructor(callback: MutationCallback) {
        this.callback = callback;
        observers.push(this);
    }
    observe = (target: Node) => this.targets.add(target);
    takeRecords = () => [];
    emit() {
        this.callback([], this);
    }
}
const scoped = () =>
    observers.filter((observer) =>
        [...observer.targets].some(
            (target) => isElement(target) && target.matches('.dg-dropdown > span'),
        ),
    );
const Fixture = ({label = 'Before', disabled = false, scrolling = false}) => (
    <NativeGlassScrollContext value={scrolling}>
        <DropdownMenu items={[]} switcher={<button disabled={disabled}>{label}</button>} />
    </NativeGlassScrollContext>
);
beforeEach(() => {
    observers.length = 0;
    support.enabled = false;
    support.native = false;
    act(() => setLiquidGlass(true));
    vi.stubGlobal('MutationObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it.each(['web', 'glass-off', 'scrolling'])('does not observe a native descriptor in %s', (mode) => {
    support.enabled = mode !== 'web';
    support.native = mode !== 'web';
    if (mode === 'glass-off') act(() => setLiquidGlass(false));
    render(<Fixture scrolling={mode === 'scrolling'} />);
    expect(scoped()).toHaveLength(0);
});

it('reads current DOM on enable, tracks mutations and disconnects on disable/unmount', () => {
    const {rerender, unmount} = render(<Fixture />);
    rerender(<Fixture label="While unsupported" disabled />);
    expect(scoped()).toHaveLength(0);
    support.enabled = true;
    support.native = true;
    rerender(<Fixture label="While unsupported" disabled />);
    expect(scoped()).toHaveLength(1);
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({
        label: 'While unsupported',
        disabled: true,
    });
    const observer = scoped()[0];
    if (!observer) throw new Error('Missing descriptor observer');
    act(() => {
        const button = screen.getByRole('button');
        button.textContent = 'Current';
        button.removeAttribute('disabled');
        observer.emit();
    });
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({
        label: 'Current',
        disabled: false,
    });
    act(() => setLiquidGlass(false));
    rerender(<Fixture label="Reenabled" />);
    expect(observer.disconnect).toHaveBeenCalledTimes(1);
    expect(scoped()).toHaveLength(0);
    act(() => setLiquidGlass(true));
    expect(scoped()).toHaveLength(1);
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({label: 'Reenabled'});
    const last = scoped()[0];
    unmount();
    expect(last?.disconnect).toHaveBeenCalledTimes(1);
});

it('keeps one live observer through StrictMode replay and preference/context transitions', () => {
    support.native = true;
    support.enabled = false;
    const fixture = (scrolling: boolean, label: string) => (
        <StrictMode>
            <Fixture scrolling={scrolling} label={label} />
        </StrictMode>
    );
    const {rerender, unmount} = render(fixture(false, 'Initial'));
    expect(scoped()).toHaveLength(1);
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({label: 'Initial'});
    rerender(fixture(true, 'While scrolling'));
    expect(scoped()).toHaveLength(0);
    rerender(fixture(false, 'After scrolling'));
    expect(scoped()).toHaveLength(1);
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({
        label: 'After scrolling',
    });
    act(() => setLiquidGlass(false));
    expect(scoped()).toHaveLength(0);
    rerender(fixture(false, 'While disabled'));
    act(() => setLiquidGlass(true));
    expect(scoped()).toHaveLength(1);
    expect(vi.mocked(useNativeGlassControl).mock.lastCall?.[1]).toMatchObject({
        label: 'While disabled',
    });
    unmount();
    expect(scoped()).toHaveLength(0);
});
