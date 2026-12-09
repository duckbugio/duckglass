import {useRef} from 'react';
import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import type {TabPlatter} from '@duckbugio/glass-native';
import {useNativeTabBarLayout} from './useNativeTabBarLayout';

const Bar = ({inset, platter}: {inset: number; platter?: TabPlatter}) => {
    const anchor = useRef<HTMLElement>(null);
    useNativeTabBarLayout(anchor, inset, platter);
    return (
        <div data-native-glass-layout-root data-testid="root">
            <nav ref={anchor} />
        </div>
    );
};

describe('native tab bar layout', () => {
    it('hands the measured platter to the search docked beside the bar', () => {
        const {getByTestId, rerender} = render(
            <Bar inset={83} platter={{height: 58, bottom: 21}} />,
        );
        const root = getByTestId('root');
        expect(root.dataset.nativeTabBar).toBe('true');
        expect(root.style.getPropertyValue('--dg-native-tab-height')).toBe('58px');
        expect(root.style.getPropertyValue('--dg-native-tab-bottom')).toBe('21px');
        // Without a measured platter the dock keeps its stylesheet size.
        rerender(<Bar inset={83} />);
        expect(root.style.getPropertyValue('--dg-native-tab-height')).toBe('');
        rerender(<Bar inset={0} platter={{height: 58, bottom: 21}} />);
        expect(root.dataset.nativeTabBar).toBeUndefined();
        expect(root.style.getPropertyValue('--dg-native-tab-bottom')).toBe('');
    });
});
