import {render, screen} from '@testing-library/react';
import {compileString} from 'sass-embedded';
import {describe, expect, it} from 'vitest';
import {Gear} from '../../lib/icons';
import {SettingsGroup} from './SettingsGroup';
import {SettingsRow} from './SettingsRow';

describe('SettingsRow', () => {
    it('leads with its icon beside the name, inside the link', () => {
        const {container} = render(
            <SettingsRow href="/settings/profile" icon={Gear} left="Profile" />,
        );
        const main = container.querySelector('a.dg-settings-row > .dg-settings-row__main');
        expect(main?.firstElementChild).toHaveClass('dg-icon');
        expect(screen.getByRole('link', {name: 'Profile'})).toHaveAttribute(
            'href',
            '/settings/profile',
        );
    });

    it('marks the chosen row of a choice with a checkmark, never a chevron', () => {
        const {container} = render(
            <>
                <SettingsRow left="Light" pressed onClick={() => undefined} />
                <SettingsRow left="Dark" pressed={false} onClick={() => undefined} />
            </>,
        );
        const [light, dark] = container.querySelectorAll('button');
        expect(light).toHaveAttribute('aria-pressed', 'true');
        expect(light.querySelector('.dg-settings-row__check')).not.toBeNull();
        expect(dark.querySelector('.dg-settings-row__check')).toBeNull();
        expect(container.querySelector('.dg-settings-row__chevron')).toBeNull();
    });

    it('draws no icon box without an icon', () => {
        const {container} = render(<SettingsRow left="Language" />);
        expect(container.querySelector('.dg-icon')).toBeNull();
    });
});

describe('SettingsGroup', () => {
    it('keeps its title in sentence case', () => {
        render(<SettingsGroup title="Workspace">row</SettingsGroup>);
        expect(screen.getByText('Workspace')).toHaveClass('dg-settings-group__header');
        const {css} = compileString(`@use 'src/settings/SettingsHub/SettingsHub';`, {
            loadPaths: [process.cwd()],
        });
        const header = /\.dg-settings-group__header\s*\{([^{}]*)/.exec(css)?.[1] ?? '';
        expect(header).not.toMatch(/text-transform/);
    });
});
