import type {FC, MouseEvent as ReactMouseEvent, ReactNode} from 'react';

import {ChevronRight} from '../../lib/icons';
import {Icon} from '../../core';

export type SettingsRowProps = {
    /** @default false */
    active?: boolean;
    /** A choice: whether the row is the selected one. */
    pressed?: boolean;
    onClick?: (event: ReactMouseEvent) => void;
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
    left,
    right,
    chevron,
}: Pick<SettingsRowProps, 'left' | 'right'> & {chevron: boolean}) => (
    <>
        <span className="dg-settings-row__main">{left}</span>
        {right ? <span className="dg-settings-row__accessory">{right}</span> : null}
        {chevron ? (
            <Icon data={ChevronRight} size={22} className="dg-settings-row__chevron" />
        ) : null}
    </>
);

/** Without an action or address the row only shows its value. */
export const SettingsRow: FC<SettingsRowProps> = ({
    active = false,
    onClick,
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
    const className = `dg-settings-row${active ? ' dg-settings-row_active' : ''}${destructive ? ' dg-settings-row_destructive' : ''}`;
    const content = (
        <RowContent left={left} right={right} chevron={showChevron && !disabled && interactive} />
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
