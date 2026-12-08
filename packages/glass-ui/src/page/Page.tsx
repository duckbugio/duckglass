import type {ReactNode} from 'react';
import {useLiquidGlassMaterial} from '../lib/useLiquidGlassMaterial';
import './PageFrame.scss';

/** The shared viewport frame for workspaces without a right rail. */
export function Page({
    children,
    className,
    workspaceClassName,
    toolbarOverlay = true,
}: {
    children: ReactNode;
    className?: string;
    workspaceClassName?: string;
    toolbarOverlay?: boolean;
}) {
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
            <div className={['dg-rail-layout__main', workspaceClassName].filter(Boolean).join(' ')}>
                {children}
            </div>
        </div>
    );
}
