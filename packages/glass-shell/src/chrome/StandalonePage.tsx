import type {ReactNode} from 'react';

export type StandalonePageProps = {
    /** The panel's content: the form or the message of the page. */
    children: ReactNode;
    /** Above the panel: the app's mark and name, a language switch. */
    header?: ReactNode;
    /** Over the content inside the panel: an expired link, a sign-in error. */
    notice?: ReactNode;
    /** Under the content inside the panel: "No account? Sign up". */
    secondary?: ReactNode;
    /** At the bottom of the page: legal links, a version. */
    footer?: ReactNode;
};

/**
 * The frame of a standalone route (`layout: 'standalone'`: sign-in, sign-up, a public page): a
 * centred panel of at most 520 px on the canvas, clear of the safe areas and of the macOS
 * titlebar, with optional header, notice, secondary and footer slots. Ported from DuckBug's
 * AuthPageShell; the page brings no layout styles of its own.
 */
export function StandalonePage({children, header, notice, secondary, footer}: StandalonePageProps) {
    return (
        <main className="dg-standalone-page">
            {header ? <header className="dg-standalone-page__header">{header}</header> : null}
            <div className="dg-standalone-page__panel">
                {notice ? <div className="dg-standalone-page__notice">{notice}</div> : null}
                {children}
                {secondary ? (
                    <div className="dg-standalone-page__secondary">{secondary}</div>
                ) : null}
            </div>
            {footer ? <footer className="dg-standalone-page__footer">{footer}</footer> : null}
        </main>
    );
}
