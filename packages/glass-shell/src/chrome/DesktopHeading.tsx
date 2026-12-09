import {BackLink} from '@duckbugio/glass-ui/page';
import {useScreen} from '../app/context';

/**
 * The desktop and macOS heading of a screen below its section's root (a settings destination):
 * Back to the route's `parent` and the route's title, where the phone shows them in its
 * navigation bar. A root screen has neither, and a page in a rail layout draws its own toolbar,
 * so its heading is hidden by the stylesheet.
 */
export function DesktopHeading() {
    const screen = useScreen();
    if (screen.root || !screen.backHref || screen.layout !== 'shell') return null;
    return (
        <header className="dg-desktop-heading">
            <BackLink to={screen.backHref} />
            <h1 className="dg-desktop-heading__title">{screen.title}</h1>
        </header>
    );
}
