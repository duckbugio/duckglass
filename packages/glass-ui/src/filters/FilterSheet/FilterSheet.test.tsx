import type {ReactNode} from 'react';
import {renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {LayoutMediaProvider} from '../../layout/layoutMediaContext';
import {useFilterSheet} from './FilterSheet';

describe('useFilterSheet', () => {
    it.each([true, false])('uses the compact layout (%s) outside the toolbar', (mobile) => {
        const wrapper = ({children}: {children: ReactNode}) => (
            <LayoutMediaProvider isMobileLayout={mobile}>{children}</LayoutMediaProvider>
        );
        expect(renderHook(useFilterSheet, {wrapper}).result.current).toBe(mobile);
    });
});
