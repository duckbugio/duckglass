import {icons} from '@duckbugio/glass-icons';
import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {Icon} from '../core/primitives';
import {Gear, glassIconOf, iconComponent, iconSymbol, isGlassIcon} from './icons';

describe('icon sources', () => {
    it('reads the SF Symbol from a GlassIcon or from a component made of one', () => {
        expect(iconSymbol(icons.settings)).toBe('gearshape');
        expect(iconSymbol(Gear)).toBe('gearshape');
        expect(glassIconOf(iconComponent(icons.share))).toBe(icons.share);
        expect(iconSymbol(() => null, 'plus')).toBe('plus');
        expect(isGlassIcon(Gear)).toBe(false);
    });

    it('makes one component per icon and draws either kind', () => {
        expect(iconComponent(icons.plus)).toBe(iconComponent(icons.plus));
        const {container} = render(
            <>
                <Icon data={icons.plus} />
                <Icon data={Gear} />
            </>,
        );
        expect(container.querySelectorAll('svg.dg-icon')).toHaveLength(2);
    });
});
