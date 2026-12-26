import {icons} from '@duckbugio/glass-icons';
import {Dialog, SvgIcon, getCompactMediaQuery, useMediaQuery} from '@duckbugio/glass-ui';
import {
    PageContainer,
    SettingsGroup,
    SettingsGroups,
    SettingsRow,
} from '@duckbugio/glass-ui/settings';
import {MobileToolbarScopeContext} from '@duckbugio/glass-ui/internal';
import {HeaderToolbarAction} from '@duckbugio/glass-ui/page';
import {useNativeGlassControl, useNativeGlassNavigate} from '@duckbugio/glass-ui/native';
import {Fragment, useCallback, useRef, useState} from 'react';
import {Navigate, type RouteObject} from 'react-router';
import {useManifest, useNavStateOf} from '../app/context';
import {t} from '../intl';
import {type NavItem, moreGroups, useNavItems} from '../manifest/nav';
import {MORE_PATH} from '../manifest/screen';
import type {AccountSlot} from '../manifest/types';
import {glassRoute} from '../router/glassRoute';
import {useSpaLinkProps} from '../router/links';
import {AccountMark} from './Account';
import {WorkspaceMenu} from './MobileAccount';

const PICTURE = 40;
const PERSON = 34;

const noSubtitle = () => undefined;

/** The workspace: a row that opens the app's switcher in a sheet. */
function Workspace({account}: {account: AccountSlot}) {
    const {avatar, person} = useNavStateOf();
    const useSubtitle = account.workspace?.useSubtitle ?? noSubtitle;
    const subtitle = useSubtitle();
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);
    if (!account.menu || !avatar) return null;
    const title = account.workspace?.title() ?? t('account');
    return (
        <>
            <SettingsRow
                leading={person ? <AccountMark avatar={avatar} size={PICTURE} /> : undefined}
                leadingSize={person ? PICTURE : undefined}
                left={
                    <strong className="dg-more-page__workspace">
                        {person ? avatar.name : title}
                    </strong>
                }
                details={subtitle ? [subtitle] : undefined}
                right={<SvgIcon icon={icons.chevronsUpDown} size={18} />}
                showChevron={false}
                onClick={() => setOpen(true)}
            />
            <Dialog open={open} size="s" title={title} onClose={close}>
                <Dialog.Header caption={title} />
                <Dialog.Body>
                    <div className="dg-profile-layer">
                        <WorkspaceMenu close={close} />
                    </div>
                </Dialog.Body>
            </Dialog>
        </>
    );
}

/** The person in the header's corner: their own page holds the account and signs them out. */
function Person({account}: {account: AccountSlot}) {
    const {avatar, person} = useNavStateOf();
    const owner = person ?? avatar;
    // A photo that arrives later is a new control: the native bar reads its picture once.
    return owner ? (
        <MobileToolbarScopeContext value>
            <HeaderToolbarAction slot="person">
                <PersonLink key={owner.src} owner={owner} account={account} />
            </HeaderToolbarAction>
        </MobileToolbarScopeContext>
    ) : null;
}

function PersonLink({owner, account}: {owner: {src?: string; name: string}; account: AccountSlot}) {
    const anchor = useRef<HTMLAnchorElement>(null);
    const link = useSpaLinkProps()(account.path);
    const navigate = useNativeGlassNavigate();
    const native = useNativeGlassControl(anchor, {
        label: owner.name,
        symbol: 'person.crop.circle',
        iconSize: PERSON,
        picture: !account.icon,
        onActivate: (event) => navigate(account.path, event),
    });
    return (
        <a
            {...native}
            {...link}
            ref={anchor}
            className="dg-more-page__person"
            aria-label={owner.name}
        >
            <AccountMark avatar={owner} size={PERSON} />
        </a>
    );
}

function Sections({rows}: {rows: NavItem[]}) {
    const link = useSpaLinkProps();
    return rows.map((item) => (
        <SettingsRow
            key={item.id}
            icon={item.icon}
            iconTone={item.iconTone}
            left={item.title}
            right={item.badge}
            {...link(item.href)}
        />
    ));
}

/** The page of a fixed dock's last tab: the workspace, the sections that are no tab, the person. */
function MorePage() {
    const manifest = useManifest();
    const groups = moreGroups(manifest, useNavItems());
    const {account, more: Own, moreRows: Rows} = manifest;
    // The sidebar lists every section: this page is the phone's.
    if (!useMediaQuery(getCompactMediaQuery())) return <Navigate to="/" replace />;
    const unnamed = groups.filter(({title}) => !title);
    return (
        <PageContainer className="dg-more-page">
            {account ? <Person account={account} /> : null}
            <SettingsGroups>
                {account?.menu || unnamed.length ? (
                    <SettingsGroup>
                        {account ? <Workspace account={account} /> : null}
                        {unnamed.map(({id, rows}) => (
                            <Fragment key={id}>
                                <Sections rows={rows} />
                                {Rows ? <Rows group={id} /> : null}
                            </Fragment>
                        ))}
                    </SettingsGroup>
                ) : null}
                {groups
                    .filter(({title}) => title)
                    .map(({id, title, rows}) => (
                        <SettingsGroup key={id} title={title}>
                            <Sections rows={rows} />
                            {Rows ? <Rows group={id} /> : null}
                        </SettingsGroup>
                    ))}
                {Own ? <Own /> : null}
            </SettingsGroups>
        </PageContainer>
    );
}

export const moreRoute: RouteObject = {
    path: MORE_PATH,
    element: <MorePage />,
    handle: glassRoute({title: () => t('menu')}),
};
