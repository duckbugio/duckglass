import type {HTMLAttributes, ReactNode} from 'react';
import './PageFrame.scss';

export type PageContentProps = HTMLAttributes<HTMLDivElement> & {
    children: ReactNode;
};

/**
 * Shared full-bleed, fill-height content region below an inset workspace toolbar.
 * The application shell already owns the page's `main` landmark, so this component
 * deliberately renders a neutral div instead of nesting another `main` element.
 */
export const PageContent = ({children, className, ...props}: PageContentProps) => (
    <div className={['dg-page-content', className].filter(Boolean).join(' ')} {...props}>
        {children}
    </div>
);
