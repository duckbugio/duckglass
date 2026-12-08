import type {ReactNode} from 'react';
import {useEffect} from 'react';

import {useLayoutMedia} from '../../layout/layoutMediaContext';
import {isSettingsHubSection} from '../../lib/settingsNavigation';
import {SettingsMenuPresentationProvider} from '../../lib/settingsMenuPresentation';
import {SettingsHub} from '../SettingsHub';
import {SideMenuLayout} from '../SideMenuLayout';
import {t} from '../../intl';

const noop = () => {};

export type SettingsSideStackMenuHelpers = {
    closeMobileDrawer: () => void;
};

type SettingsSideStackLayoutProps<TSection extends string> = {
    section: TSection;
    setSection: (section: TSection, options?: {replace?: boolean}) => void;
    /** A section in a URL on the desktop instead of a hub (e.g. general/main). */
    desktopFallbackSection: TSection;
    menu: ReactNode | ((helpers: SettingsSideStackMenuHelpers) => ReactNode);
    content: ReactNode;
    /** The header of the settings screen (hub and hat with a stack on the mobile). */
    settingsPageTitle?: ReactNode;
    mobileMenuTitle?: ReactNode;
    mobileMenuOpenLabel?: ReactNode;
    /**
     * Includes island-version of desktop mode (see SideMenuLayout.island).
     * On the mobile phone (hub/stack) the flag is ignored - the design is already full-screen.
     */
    island?: boolean;
};

function resolveMenu(
    menu: ReactNode | ((helpers: SettingsSideStackMenuHelpers) => ReactNode),
    closeMobileDrawer: () => void,
): ReactNode {
    return typeof menu === 'function' ? menu({closeMobileDrawer}) : menu;
}

export function SettingsSideStackLayout<TSection extends string>({
    section,
    setSection,
    desktopFallbackSection,
    menu,
    content,
    settingsPageTitle,
    mobileMenuTitle,
    mobileMenuOpenLabel,
    island = false,
}: SettingsSideStackLayoutProps<TSection>): ReactNode {
    const {isMobileLayout: isMobile} = useLayoutMedia();
    const pageTitle = settingsPageTitle ?? t('common.settings');
    const drawerTitle = mobileMenuTitle ?? pageTitle;
    const openLabel = mobileMenuOpenLabel ?? pageTitle;

    // Router navigation becomes available after parent layout effects have mounted.
    useEffect(() => {
        if (!isSettingsHubSection(section)) return;
        if (!isMobile) {
            setSection(desktopFallbackSection, {replace: true});
        }
    }, [section, setSection, desktopFallbackSection, isMobile]);

    if (isMobile && isSettingsHubSection(section)) {
        return (
            <SettingsMenuPresentationProvider value="mobileHub">
                <SettingsHub>{resolveMenu(menu, noop)}</SettingsHub>
            </SettingsMenuPresentationProvider>
        );
    }

    return (
        <SideMenuLayout
            suppressMobileToolbar
            mobileMenuTitle={drawerTitle}
            mobileMenuOpenLabel={openLabel}
            menu={(helpers) => resolveMenu(menu, helpers.closeMobileDrawer)}
            content={content}
            island={island}
        />
    );
}
