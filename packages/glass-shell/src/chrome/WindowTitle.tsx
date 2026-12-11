import {WindowTitlebar} from '@duckbugio/glass-ui/internal';
import {useLayoutEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {useManifest, useScreen} from '../app/context';

const noSubtitle = (): string | undefined => undefined;

/** The macOS window titlebar: one drag region and the app · section · page title. */
export const WindowTitle = () => {
    const {app} = useManifest();
    const screen = useScreen();
    const useSubtitle = app.useSubtitle ?? noSubtitle;
    const subtitle = useSubtitle();
    const [titlebar, setTitlebar] = useState<HTMLElement | null>(null);
    useLayoutEffect(() => setTitlebar(document.querySelector('.dg-window-titlebar')), []);
    const section = screen.section?.title();
    const parts = [
        app.name,
        subtitle,
        section,
        screen.title === section ? undefined : screen.title,
    ];
    return (
        <>
            <WindowTitlebar />
            {titlebar
                ? createPortal(
                      <span className="dg-window-titlebar__title" aria-hidden="true">
                          {parts.filter(Boolean).join(' · ')}
                      </span>,
                      titlebar,
                  )
                : null}
        </>
    );
};
