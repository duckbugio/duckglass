import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {compileString} from 'sass-embedded';
import {importers} from '../../../test/scssImporters';
import {createPortal} from 'react-dom';
import {describe, expect, it, vi} from 'vitest';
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

    it('draws the icon on a tile of the asked tone', () => {
        const {container} = render(
            <SettingsRow icon={Gear} iconTone="blue" left="Profile" onClick={() => undefined} />,
        );
        const tile = container.querySelector('.dg-settings-row__main > .dg-settings-row__tile');
        expect(tile).toHaveAttribute('data-tone', 'blue');
        expect(tile?.firstElementChild).toHaveClass('dg-icon');
        expect(screen.getByRole('button', {name: 'Profile'})).toBeInTheDocument();
    });

    it('says its quiet lines under the name, beside the leading picture', () => {
        const {container} = render(
            <SettingsRow leading={<i />} left="Mac" details={['Work', 'Online']} />,
        );
        expect(container.querySelector('i + .dg-settings-row__label')).toHaveTextContent('Mac');
        expect(container.querySelectorAll('small')).toHaveLength(2);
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
            importers,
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
            importers,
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

it('toggles the switch on its row when the row is tapped', async () => {
    const {Switch} = await import('../../core/controls');
    let checked = false;
    render(
        <SettingsRow
            left="Live"
            right={
                <Switch
                    checked={checked}
                    onUpdate={(next) => {
                        checked = next;
                    }}
                />
            }
        />,
    );
    await userEvent.setup().click(screen.getByText('Live'));
    expect(checked).toBe(true);
});

it('keeps a button on the right named by its own text and leaves its tap to it', async () => {
    let taps = 0;
    render(
        <SettingsRow
            left="The assistant is not set up yet"
            right={
                <button
                    type="button"
                    onClick={() => {
                        taps += 1;
                    }}
                >
                    Set up
                </button>
            }
        />,
    );
    const button = screen.getByRole('button', {name: 'Set up'});
    await userEvent.setup().click(button);
    expect(taps).toBe(1);
});

describe('SettingsRow with a control on the right', () => {
    it('names a switch, a text field and a select by the row label', async () => {
        const {Switch} = await import('../../core/controls');
        const {TextInput} = await import('../../core/fields');
        const {Select} = await import('../../core/select');
        render(
            <>
                <SettingsRow left="Live" right={<Switch checked={false} />} />
                <SettingsRow left="Server name" right={<TextInput value="" />} />
                <SettingsRow
                    left="Region"
                    right={<Select options={[{value: 'eu', content: 'Europe'}]} value={['eu']} />}
                />
            </>,
        );
        expect(screen.getByRole('switch', {name: 'Live'})).toBeInTheDocument();
        expect(screen.getByRole('textbox', {name: 'Server name'})).toBeInTheDocument();
        expect(screen.getByRole('combobox', {name: 'Region'})).toBeInTheDocument();
    });

    it('toggles once on a tap on the switch itself and never when disabled', async () => {
        const {Switch} = await import('../../core/controls');
        const onUpdate = vi.fn();
        const {rerender} = render(
            <SettingsRow left="Live" right={<Switch checked={false} onUpdate={onUpdate} />} />,
        );
        const user = userEvent.setup();
        await user.click(screen.getByRole('switch'));
        expect(onUpdate).toHaveBeenCalledOnce();
        rerender(
            <SettingsRow
                left="Live"
                right={<Switch checked={false} disabled onUpdate={onUpdate} />}
            />,
        );
        await user.click(screen.getByText('Live'));
        expect(onUpdate).toHaveBeenCalledOnce();
    });

    it('ignores a click that bubbles from a portal the accessory opened', async () => {
        const {Switch} = await import('../../core/controls');
        const onUpdate = vi.fn();
        const Popup = () => createPortal(<p>Popup text</p>, document.body);
        render(
            <SettingsRow
                left="Live"
                right={
                    <>
                        <Switch checked={false} onUpdate={onUpdate} />
                        <Popup />
                    </>
                }
            />,
        );
        await userEvent.setup().click(screen.getByText('Popup text'));
        expect(onUpdate).not.toHaveBeenCalled();
    });
});
