import {type ReactNode, useLayoutEffect, useRef} from 'react';

import './SheetFooter.scss';

/** Actions that float over the end of a sheet's content, which scrolls out from under them. */
export function SheetFooter({className, children}: {className?: string; children: ReactNode}) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const footer = ref.current;
        const owner = footer?.parentElement;
        if (!footer || !owner) return undefined;
        const measure = () =>
            owner.style.setProperty('--dg-sheet-footer-height', `${footer.offsetHeight}px`);
        measure();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
        observer?.observe(footer);
        return () => {
            observer?.disconnect();
            owner.style.removeProperty('--dg-sheet-footer-height');
        };
    }, []);
    return (
        <div ref={ref} className={className ? `dg-sheet-footer ${className}` : 'dg-sheet-footer'}>
            {children}
        </div>
    );
}
