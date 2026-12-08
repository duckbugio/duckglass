import {type ReactNode, useState} from 'react';
import {useNavigation} from '../../navigation/NavigationContext';
import {shouldHandleSpaLinkNavigation} from '../../navigation/shouldHandleSpaLinkNavigation';
import {ChevronRight} from '../../lib/icons';
import {Icon} from '../../core';

import './SheetSection.scss';

/** One thing known about the subject of a sheet; a row with a chevron opens what it names. */
export function SheetFact({
    label,
    children,
    to,
    onClick,
    dialog,
    stacked = false,
}: {
    label: string;
    children?: ReactNode;
    to?: string;
    /** Instead of following the link, unless it opens elsewhere. */
    onClick?: () => void;
    dialog?: (close: () => void) => ReactNode;
    /** A value longer than a few words stands under its label, never squeezed beside it. */
    stacked?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const navigation = useNavigation();
    const opens = Boolean(to ?? onClick ?? dialog);
    const className = stacked ? 'dg-sheet-fact dg-sheet-fact--stacked' : 'dg-sheet-fact';
    const row = (
        <>
            <span className="dg-sheet-fact__label">{label}</span>
            <span className="dg-sheet-fact__value">{children}</span>
            {opens && <Icon data={ChevronRight} size={16} />}
        </>
    );
    if (to) {
        const link = navigation.linkProps(to);
        return (
            <a
                className={className}
                href={link.href}
                onClick={(event) => {
                    if (onClick && shouldHandleSpaLinkNavigation(event)) {
                        event.preventDefault();
                        onClick();
                        return;
                    }
                    link.onClick?.(event);
                }}
            >
                {row}
            </a>
        );
    }
    if (!opens) return <div className={className}>{row}</div>;
    return (
        <>
            <button type="button" className={className} onClick={onClick ?? (() => setOpen(true))}>
                {row}
            </button>
            {open && dialog?.(() => setOpen(false))}
        </>
    );
}
