import {icons} from '@duckbugio/glass-icons';
import {Drawer, IconButton, SvgIcon} from '@duckbugio/glass-ui';
import {ScrollArea} from '@duckbugio/glass-ui/page';
import {useManifest, useScreen} from '../app/context';
import {useNavItems} from '../manifest/nav';
import {t} from '../intl';
import {MobileAccount} from './MobileAccount';
import {SectionNav} from './Sidebar';
import {syncMobileMenuPose} from './useMobileMenuMotion';

type MobileMenuProps = {
    open: boolean;
    /** A modal layer once it rests open (useMobileMenuMotion), not while it is dragged in. */
    modal: boolean;
    onClose: () => void;
};

/** The phone's menu: every section in groups over the blurred page, the account at its foot. */
export const MobileMenu = ({open, modal, onClose}: MobileMenuProps) => {
    const manifest = useManifest();
    const screen = useScreen();
    const items = useNavItems();
    return (
        <Drawer
            open={open}
            modal={modal}
            onOpenChange={(next) => !next && onClose()}
            placement="left"
            // useMobileMenuMotion keeps the drawer present until the menu has gone.
            exitDuration={0}
            backdrop="clear"
            nativeBackground="visible"
            title={t('menu')}
        >
            <div
                className="dg-mobile-menu"
                ref={syncMobileMenuPose}
                role="presentation"
                // The menu covers the whole page: a tap beside its rows closes it.
                onClick={(event) => {
                    const target = event.target as Element;
                    // A press in a sheet opened from here bubbles through React, not the DOM.
                    if (event.currentTarget.contains(target) && !target.closest('a, button'))
                        onClose();
                }}
            >
                {/* The app's name, and the button that opened the menu, to put it away. */}
                <header className="dg-mobile-menu__header">
                    <h2 className="dg-mobile-menu__title">{manifest.app.name}</h2>
                    <IconButton
                        native={icons.panelLeft}
                        className="dg-mobile-header-glass-control"
                        aria-label={t('closeMenu')}
                        onClick={onClose}
                    >
                        <SvgIcon icon={icons.panelLeft} size={24} />
                    </IconButton>
                </header>
                <ScrollArea className="dg-mobile-menu__content">
                    <SectionNav
                        items={items}
                        activeId={screen.activeId}
                        collapsed={false}
                        titled
                        onNavigate={onClose}
                    />
                </ScrollArea>
                {manifest.account ? (
                    <footer className="dg-mobile-menu__footer">
                        <MobileAccount />
                    </footer>
                ) : null}
            </div>
        </Drawer>
    );
};
