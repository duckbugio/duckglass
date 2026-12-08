import {Drawer} from '@duckbug/glass-ui';
import {ScrollArea} from '@duckbug/glass-ui/page';
import {useManifest, useScreen} from '../app/context';
import {useNavItems} from '../manifest/nav';
import {t} from '../intl';
import {AccountEntry} from './Account';
import {SectionNav} from './Sidebar';
import {syncMobileMenuPose} from './useMobileMenuMotion';

type MobileMenuProps = {
    open: boolean;
    /** A modal layer once it rests open (useMobileMenuMotion), not while it is dragged in. */
    modal: boolean;
    onClose: () => void;
};

/** The phone's drawer: every section in groups, the app's name, the account at its foot. */
export const MobileMenu = ({open, modal, onClose}: MobileMenuProps) => {
    const manifest = useManifest();
    const screen = useScreen();
    const items = useNavItems(manifest);
    return (
        <Drawer
            open={open}
            modal={modal}
            onOpenChange={(next) => !next && onClose()}
            placement="left"
            // useMobileMenuMotion keeps the drawer present until the workspace has returned.
            exitDuration={0}
            backdrop="clear"
            nativeBackground="visible"
            title={t('menu')}
        >
            <div className="dg-mobile-menu" ref={syncMobileMenuPose}>
                <div className="dg-mobile-menu__head">
                    <strong>{manifest.app.name}</strong>
                </div>
                <ScrollArea className="dg-mobile-menu__content">
                    <SectionNav
                        items={items}
                        activeId={screen.activeId}
                        collapsed={false}
                        onNavigate={onClose}
                    />
                </ScrollArea>
                {manifest.account ? (
                    <footer className="dg-mobile-menu__footer">
                        <AccountEntry collapsed={false} modal />
                    </footer>
                ) : null}
            </div>
        </Drawer>
    );
};
