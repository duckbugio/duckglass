import type {ReactNode} from 'react';
import {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
import './PageFrame.scss';

export type PageProps = {
    children: ReactNode;
    className?: string;
    /** A class on the main column (`.dg-rail-layout__main`) inside the frame. */
    mainClassName?: string;
    toolbarOverlay?: boolean;
};

/** The shared viewport frame for pages without a right rail. */
export function Page({children, className, mainClassName, toolbarOverlay = true}: PageProps) {
    const glass = useLiquidGlassMaterial();
    return (
        <div
            data-glass-material={glass ? 'true' : undefined}
            className={[
                'dg-rail-layout',
                'dg-rail-layout--closed',
                toolbarOverlay && 'dg-rail-layout--toolbar-overlay',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
        >
            <div className={['dg-rail-layout__main', mainClassName].filter(Boolean).join(' ')}>
                {children}
            </div>
        </div>
    );
}
