import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('SettingsRow with a long value', () => {
    it('gives the name up to 60% and ellipsizes a text value in the rest', () => {
        const {container} = render(
            <SettingsRow left="Terminal" right="1234567890-very-long-terminal-identifier" />,
        );
        const value = container.querySelector(
            '.dg-settings-row__accessory > .dg-settings-row__text',
        );
        expect(value).toHaveTextContent('1234567890-very-long-terminal-identifier');
        const {css} = compileString(`@use 'src/settings/SettingsHub/SettingsHub';`, {
            loadPaths: [process.cwd()],
        });
        const rule = (selector: string) =>
            new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^{}]*)`).exec(
                css,
            )?.[1] ?? '';
        expect(
            rule('.dg-settings-row:has(> .dg-settings-row__accessory) > .dg-settings-row__main'),
        ).toMatch(/max-width:\s*60%/);
        expect(rule('.dg-settings-row > .dg-settings-row__accessory')).toMatch(/min-width:\s*0/);
        expect(css).toMatch(
            /\.dg-settings-row__text,\s*\.dg-settings-row > \.dg-settings-row__accessory > \.dg-text\s*\{[^}]*text-overflow:\s*ellipsis/,
        );
    });

    it('names a control on the right by the row label', async () => {
        const {DatePicker} = await import('../../date-picker/index');
        render(<SettingsRow left="Due date" right={<DatePicker placeholder="Pick" />} />);
        const input = document.querySelector('input[type="date"]');
        const labelId = input?.getAttribute('aria-labelledby');
        expect(labelId).toBeTruthy();
        expect(document.getElementById(labelId ?? '')).toHaveTextContent('Due date');
        expect(input).not.toHaveAttribute('aria-label');
    });
});

it('focuses the field on its row when the row is tapped anywhere', async () => {
    render(<SettingsRow left="New password" right={<input aria-label="New password" />} />);
    await userEvent.setup().click(screen.getByText('New password'));
    expect(screen.getByRole('textbox', {name: 'New password'})).toHaveFocus();
});
