import type React from 'react';
import {type CSSProperties, type FC} from 'react';

import './PageContainer.scss';

interface PageContainerProps {
    children: React.ReactNode;
    className?: string;
    /** Visual top gap at every breakpoint; native chrome clearance remains the minimum. */
    paddingTop?: number;
    /**
     * The page hosts the only SideMenuLayout-island.
     * It occupies an accessible height, centering the island between the same outer
     * It doesn't scroll through the skin of the page.
     * Gets the same standard top-gap as regular pages.
     *
     * The clear `paddingTop` always beats the `island`.
     */
    island?: boolean;
}

export const PageContainer: FC<PageContainerProps> = ({
    children,
    className,
    paddingTop,
    island = false,
}) => {
    const customStyle =
        paddingTop === undefined
            ? undefined
            : ({'--dg-page-container-padding-top': `${paddingTop}px`} as CSSProperties);
    const rootClassName = `dg-page-container${island ? ' dg-page-container_island' : ''}${className ? ` ${className}` : ''}`;

    return (
        <div className={rootClassName} style={customStyle}>
            {children}
        </div>
    );
};
