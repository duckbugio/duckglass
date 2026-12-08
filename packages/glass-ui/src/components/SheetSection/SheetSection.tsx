import type {ReactNode} from 'react';

import './SheetSection.scss';

/**
 * One block of a sheet: its name above a single surface with everything it holds. With no
 * `title` it is a bare group: the lead or the description, which say what they are.
 */
export const SheetSection = ({
    title,
    aside,
    progress,
    plain = false,
    heading = 'group',
    children,
}: {
    title?: ReactNode;
    aside?: ReactNode;
    /** Shown under the name, for the whole block. */
    progress?: ReactNode;
    /** The children bring their own surfaces. */
    plain?: boolean;
    /**
     * `group`: the quiet label of a grouped surface, as in settings. `content`: the heading of
     * a page that is read (results, a summary, a conversation), larger than its text.
     */
    heading?: 'group' | 'content';
    children?: ReactNode;
}) => (
    <section
        className="dg-sheet-section"
        data-heading={heading === 'content' ? heading : undefined}
    >
        {title || aside ? (
            <header className="dg-sheet-section__header">
                {title ? <h3>{title}</h3> : null}
                {aside}
            </header>
        ) : null}
        {progress && <div className="dg-sheet-section__progress">{progress}</div>}
        {plain ? children : <div className="dg-sheet-group">{children}</div>}
    </section>
);
