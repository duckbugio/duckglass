import {type FC, type MouseEvent as ReactMouseEvent, type ReactNode, useId} from 'react';

import {Check, ChevronRight, type IconSource} from '../../lib/icons';
import {Icon} from '../../core';
import {FieldLabelContext} from '../../core/fieldLabel';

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
    left: ReactNode;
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

const RowContent = ({
    icon,
    left,
    right,
    chevron,
    labelId,
}: Pick<SettingsRowProps, 'icon' | 'left' | 'right'> & {chevron: boolean; labelId?: string}) => (
    <>
        <span className="dg-settings-row__main">
            {icon ? <Icon data={icon} size={22} /> : null}
            {labelId ? <span id={labelId}>{left}</span> : left}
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

/** Without an action or address the row only shows its value. */
export const SettingsRow: FC<SettingsRowProps> = ({
    active = false,
    onClick,
    icon,
    left,
    right,
    showChevron = true,
    disabled = false,
    destructive = false,
    href,
    newTab,
    pressed,
}) => {
    const interactive = Boolean(href ?? onClick);
    const className = rowClassName(active, destructive);
    const labelId = useId();
    const content = (
        <RowContent
            icon={icon}
            left={left}
            labelId={interactive ? undefined : labelId}
            {...accessoryOf({right, pressed, chevron: showChevron && !disabled && interactive})}
        />
    );

    if (href && !disabled) {
        return (
            <a
                className={className}
                href={href}
                onClick={onClick}
                target={newTab ? '_blank' : undefined}
                rel={newTab ? 'noopener noreferrer' : undefined}
            >
                {content}
            </a>
        );
    }

    // A row with a control in it is that control's label: a tap anywhere on the row focuses the
    // field or opens the choice, as an iOS form row does.
    if (!interactive) return <label className={className}>{content}</label>;

    return (
        <button
            type="button"
            className={className}
            disabled={disabled}
            aria-pressed={pressed}
            onClick={onClick}
        >
            {content}
        </button>
    );
};
