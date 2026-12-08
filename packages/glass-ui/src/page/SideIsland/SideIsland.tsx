import {type HTMLAttributes, type ReactNode} from 'react';

import './SideIsland.scss';

type SideIslandProps = HTMLAttributes<HTMLElement> & {
    children: ReactNode;
};

type SideIslandHeaderProps = {
    title: ReactNode;
    actions?: ReactNode;
    headingLevel?: 2 | 3;
};

/** The material of a page's side island: an overview or an activity rail beside the content. */
export const SideIsland = ({children, className, ...props}: SideIslandProps) => (
    <aside {...props} className={['dg-side-island', className].filter(Boolean).join(' ')}>
        {children}
    </aside>
);

/** Shared title row and spacing anchor for every right-rail island. */
export const SideIslandHeader = ({title, actions, headingLevel = 2}: SideIslandHeaderProps) => {
    const Heading = headingLevel === 2 ? 'h2' : 'h3';
    return (
        <header className="dg-side-island__header">
            <Heading className="dg-side-island__title">{title}</Heading>
            {actions}
        </header>
    );
};

export const SideIslandSkeleton = ({
    rowCount = 5,
    className,
    summaryCard = false,
}: {
    rowCount?: number;
    className?: string;
    summaryCard?: boolean;
}) => (
    <SideIsland
        className={['dg-side-island--skeleton', className].filter(Boolean).join(' ')}
        aria-hidden="true"
    >
        <span className="dg-side-island__skeleton-heading" />
        {summaryCard ? (
            <div className="dg-side-island__skeleton-summary">
                <i />
                <span />
                <span />
            </div>
        ) : null}
        <div className="dg-side-island__skeleton-list">
            {Array.from({length: rowCount}, (_, index) => (
                <div className="dg-side-island__skeleton-row" key={index}>
                    <i />
                    <span />
                </div>
            ))}
        </div>
    </SideIsland>
);
