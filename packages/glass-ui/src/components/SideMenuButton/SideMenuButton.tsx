import {type FC, type MouseEvent as ReactMouseEvent, type ReactNode} from 'react';
import {Button} from '../../core';

import './SideMenuButton.scss';

type SideMenuButtonProps = {
    active: boolean;
    onClick?: (event: ReactMouseEvent) => void;
    left: ReactNode;
    right?: ReactNode;
    disabled?: boolean;
    /** The text and the icon on the left are in an accent “dangerous” color. */
    destructive?: boolean;
    /**
     * Menu item address. Set — item rendered by link, and Cmd/Ctrl+ click
     * opens it in a new tab (see `useSpaLinkProps`).
     * The button remains: the item changes only the state of the page.
     */
    href?: string;
    newTab?: boolean;
};

export const SideMenuButton: FC<SideMenuButtonProps> = ({
    active,
    onClick,
    left,
    right,
    disabled,
    destructive,
    href,
    newTab,
}) => {
    const content = (
        <span className="dg-side-menu-button__inner">
            <span
                className={`dg-side-menu-button__main${right ? ' dg-side-menu-button__main_with-right' : ''}`}
            >
                {left}
            </span>
            {right ? <span className="dg-side-menu-button__right">{right}</span> : null}
        </span>
    );
    const commonProps = {
        tone: 'ghost',
        size: 'lg',
        disabled,
        className: `dg-side-menu-button${active ? ' dg-side-menu-button-neon' : ''}${destructive ? ' dg-side-menu-button-destructive' : ''}`,
        onClick,
    } as const;

    if (href && !disabled) {
        return (
            <Button
                {...commonProps}
                href={href}
                aria-current={active ? 'page' : undefined}
                target={newTab ? '_blank' : undefined}
                rel={newTab ? 'noopener noreferrer' : undefined}
            >
                {content}
            </Button>
        );
    }

    return <Button {...commonProps}>{content}</Button>;
};
