import type {FC, MouseEvent as ReactMouseEvent, ReactNode} from 'react';

import {Check, ChevronRight, type IconSource} from '../../lib/icons';
import {Icon} from '../../core';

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

const RowContent = ({
    icon,
    left,
    right,
    chevron,
}: Pick<SettingsRowProps, 'icon' | 'left' | 'right'> & {chevron: boolean}) => (
    <>
        <span className="dg-settings-row__main">
            {icon ? <Icon data={icon} size={22} /> : null}
            {left}
        </span>
        {right ? <span className="dg-settings-row__accessory">{right}</span> : null}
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
    const content = (
        <RowContent
            icon={icon}
            left={left}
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

    if (!interactive) return <div className={className}>{content}</div>;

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
