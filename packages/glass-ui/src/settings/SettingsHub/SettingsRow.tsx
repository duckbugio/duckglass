import {
    type CSSProperties,
    type FC,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
    useId,
} from 'react';

import {Check, ChevronRight, type IconSource} from '../../lib/icons';
import {Icon} from '../../core';
import {FieldLabelContext} from '../../core/fieldLabel';
import {isElement, isHTMLTag} from '../../lib/dom/guards';

/** The tile behind a row's leading icon, as in the system's Settings. */
export type SettingsRowIconTone = 'blue' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'teal';

export type SettingsRowProps = {
    /** @default false */
    active?: boolean;
    /**
     * A choice among rows (appearance, a language): whether this row is the chosen one. A choice
     * row shows the system checkmark when chosen and never a chevron.
     */
    pressed?: boolean;
    onClick?: (event: ReactMouseEvent) => void;
    /** The row's leading icon (a `GlassIcon`): what a hub row opens, what an action row does. */
    icon?: IconSource;
    /**
     * Draws the icon white on a coloured tile. The colour tells rows apart and never says a state;
     * every row of one list has a tile, or none has.
     */
    iconTone?: SettingsRowIconTone;
    /** A picture in the icon's place: a logo, an avatar. */
    leading?: ReactNode;
    /** The width of `leading`: the row's divider then starts at the name, past the picture. */
    leadingSize?: number;
    left: ReactNode;
    /** Quiet lines under the name: what the item is, when it was last seen. */
    details?: ReactNode[];
    right?: ReactNode;
    /** Shows the system chevron on the right, as a row that opens a page on iOS; on by default. */
    showChevron?: boolean;
    disabled?: boolean;
    /** Red line (deletion, etc.) */
    destructive?: boolean;
    /**
     * Line address. Set — line rendered by link and opened in new
     * tab on the Cmd/Ctrl+ click (see `useSpaLinkProps`).
     */
    href?: string;
    newTab?: boolean;
};

/** A value given as text ellipsizes in the room the label leaves it; a control keeps its size. */
const accessoryContent = (right: ReactNode) =>
    typeof right === 'string' || typeof right === 'number' ? (
        <span className="dg-settings-row__text">{right}</span>
    ) : (
        right
    );

const RowIcon = ({icon, tone}: {icon: IconSource; tone?: SettingsRowIconTone}) =>
    tone ? (
        <span className="dg-settings-row__tile" data-tone={tone}>
            <Icon data={icon} size={18} />
        </span>
    ) : (
        <Icon data={icon} size={22} />
    );

const RowContent = ({
    icon,
    iconTone,
    leading,
    left,
    right,
    chevron,
    labelId,
}: Pick<SettingsRowProps, 'icon' | 'iconTone' | 'leading' | 'left' | 'right'> & {
    chevron: boolean;
    labelId?: string;
}) => (
    <>
        <span className="dg-settings-row__main">
            {icon ? <RowIcon icon={icon} tone={iconTone} /> : null}
            {leading}
            {labelId ? (
                <span id={labelId} className="dg-settings-row__label">
                    {left}
                </span>
            ) : (
                left
            )}
        </span>
        {right ? (
            <span className="dg-settings-row__accessory">
                {/* A control on the right is named by the row's label, with no prop from the app. */}
                <FieldLabelContext value={labelId}>{accessoryContent(right)}</FieldLabelContext>
            </span>
        ) : null}
        {chevron ? (
            <Icon data={ChevronRight} size={22} className="dg-settings-row__chevron" />
        ) : null}
    </>
);

const rowClassName = (active: boolean, destructive: boolean) =>
    `dg-settings-row${active ? ' dg-settings-row_active' : ''}${destructive ? ' dg-settings-row_destructive' : ''}`;

/** The trailing side: a choice row shows the system checkmark on the chosen one, no chevron. */
const accessoryOf = ({
    right,
    pressed,
    chevron,
}: {
    right: ReactNode;
    pressed: boolean | undefined;
    chevron: boolean;
}): {right: ReactNode; chevron: boolean} => {
    if (pressed === undefined) return {right, chevron};
    const mark = pressed ? (
        <Icon data={Check} size={20} className="dg-settings-row__check" />
    ) : null;
    return {right: mark, chevron: false};
};

// What takes a tap itself: a control, a link, or an element focusable by Tab.
const INTERACTIVE = [
    'a[href]',
    'button',
    'input',
    'select',
    'textarea',
    'label',
    '[contenteditable]',
    '[tabindex]:not([tabindex="-1"])',
    ...[
        'button',
        'link',
        'switch',
        'checkbox',
        'radio',
        'combobox',
        'menuitem',
        'option',
        'slider',
        'tab',
        'textbox',
    ].map((role) => `[role="${role}"]`),
].join(', ');
const FIELD =
    'input:not([type="hidden"]):not([type="file"]), textarea, select, [role="switch"], [role="combobox"]';

/**
 * A tap on a row that holds a control reaches the control, as an iOS form row does: a field
 * takes focus, a switch toggles. A tap on the control itself is left to it. The row is not a
 * `<label>`: a label names a button inside it with the whole row text.
 */
const forwardRowTap = (event: ReactMouseEvent<HTMLDivElement>) => {
    const row = event.currentTarget;
    const target = isElement(event.target) ? event.target : null;
    // A click from a popup or dialog the accessory opened bubbles here through the portal.
    if (!target || !row.contains(target)) return;
    const control = target.closest(INTERACTIVE);
    if (control && row.contains(control)) return;
    const field = row.querySelector<HTMLElement>(`.dg-settings-row__accessory :is(${FIELD})`);
    if (!field || field.matches(':disabled, [aria-disabled="true"]')) return;
    const toggles =
        field.getAttribute('role') === 'switch' ||
        (isHTMLTag(field, 'input') && ['checkbox', 'radio'].includes(field.type));
    if (toggles) field.click();
    else field.focus();
};

const withDetails = (name: ReactNode, details: ReactNode[] = []) =>
    details.length ? (
        <span className="dg-settings-row__value">
            <span>{name}</span>
            {details.map((line, index) => (
                <small key={index}>{line}</small>
            ))}
        </span>
    ) : (
        name
    );

/** The divider's start past a picture `size` wide. */
const leadingInset = (size?: number) =>
    size
        ? {
              'data-leading': size,
              style: {
                  '--dg-settings-row-inset': `calc(var(--dg-space-4) + ${size}px + var(--dg-space-3))`,
              } as CSSProperties,
          }
        : undefined;

/** Without an action or address the row only shows its value. */
export const SettingsRow: FC<SettingsRowProps> = ({
    active = false,
    onClick,
    icon,
    iconTone,
    leading,
    leadingSize,
    left: name,
    details,
    right,
    showChevron = true,
    disabled = false,
    destructive = false,
    href,
    newTab,
    pressed,
}) => {
    const interactive = Boolean(href ?? onClick);
    const current = active || undefined;
    const frame = {className: rowClassName(active, destructive), ...leadingInset(leadingSize)};
    const labelId = useId();
    const left = withDetails(name, details);
    const content = (
        <RowContent
            icon={icon}
            iconTone={iconTone}
            leading={leading}
            left={left}
            labelId={interactive ? undefined : labelId}
            {...accessoryOf({right, pressed, chevron: showChevron && !disabled && interactive})}
        />
    );

    if (href && !disabled) {
        return (
            <a
                {...frame}
                href={href}
                aria-current={current}
                onClick={onClick}
                target={newTab ? '_blank' : undefined}
                rel={newTab ? 'noopener noreferrer' : undefined}
            >
                {content}
            </a>
        );
    }

    if (!interactive)
        return (
            // A pointer convenience: the controls stay reachable and named on their own.
            <div {...frame} onClick={forwardRowTap}>
                {content}
            </div>
        );

    return (
        <button
            type="button"
            {...frame}
            disabled={disabled}
            aria-pressed={pressed}
            aria-current={current}
            onClick={onClick}
        >
            {content}
        </button>
    );
};
