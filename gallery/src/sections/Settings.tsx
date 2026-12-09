import {Avatar, Button, Flex, Icon, type IconData, Switch, Text} from '@duckbugio/glass-ui';
import {
    PageContainer,
    SectionHeader,
    SettingsGroup,
    SettingsHub,
    SettingsIdentity,
    SettingsNavGroup,
    SettingsNavRow,
    SettingsRow,
    SettingsSection,
    SettingsSideStackLayout,
    SideMenuLayout,
} from '@duckbugio/glass-ui/settings';
import {useState} from 'react';

import {InfoIcon, LockIcon, PersonIcon} from '../icons';
import {Demo, Section} from '../Section';

const SECTIONS = ['profile', 'notifications', 'security'] as const;
type SettingsSectionId = (typeof SECTIONS)[number];
const ICONS: Record<SettingsSectionId, IconData> = {
    profile: PersonIcon,
    notifications: InfoIcon,
    security: LockIcon,
};
const TITLES: Record<SettingsSectionId, string> = {
    profile: 'Profile',
    notifications: 'Notifications',
    security: 'Security',
};

function Menu({active, onSelect}: {active: string; onSelect: (id: SettingsSectionId) => void}) {
    return (
        <SettingsNavGroup>
            {SECTIONS.map((id) => (
                <SettingsNavRow
                    key={id}
                    active={active === id}
                    onClick={() => onSelect(id)}
                    left={
                        <>
                            <Icon data={ICONS[id]} size={18} />
                            {TITLES[id]}
                        </>
                    }
                />
            ))}
        </SettingsNavGroup>
    );
}

function HubDemo() {
    const [push, setPush] = useState(true);
    return (
        <Demo name="SettingsHub, SettingsIdentity, SettingsGroup, SettingsRow">
            <div className="gallery-fill">
                <SettingsHub>
                    <SettingsIdentity name="Ada Lovelace" subtitle="ada@example.com" />
                    <SettingsGroup title="Account" hint="Changes apply to every device.">
                        <SettingsRow left="Profile" showChevron onClick={() => undefined} />
                        <SettingsRow
                            left="Notifications"
                            right={<Switch checked={push} onUpdate={setPush} />}
                        />
                        <SettingsRow
                            left="Language"
                            right={<Text color="secondary">English</Text>}
                            showChevron
                        />
                    </SettingsGroup>
                    <SettingsGroup>
                        <SettingsRow left="Sign out" destructive onClick={() => undefined} />
                    </SettingsGroup>
                </SettingsHub>
            </div>
        </Demo>
    );
}

function NavDemo() {
    const [active, setActive] = useState<SettingsSectionId>('profile');
    return (
        <Demo name="SettingsNavGroup, SettingsNavRow">
            <div className="gallery-fill">
                <Menu active={active} onSelect={setActive} />
            </div>
        </Demo>
    );
}

function SectionDemo() {
    return (
        <Demo name="SettingsSection, SectionHeader, PageContainer" wide>
            <div className="gallery-fill">
                <PageContainer>
                    <SectionHeader title="Account" subtitle="A page header above its sections." />
                    <SettingsSection
                        titleKey="gallery.settings.profile"
                        subtitleKey="gallery.settings.profileHint"
                    >
                        <Flex gap={12} alignItems="center">
                            <Avatar name="Ada Lovelace" size={40} />
                            <Button tone="secondary">Change photo</Button>
                        </Flex>
                    </SettingsSection>
                </PageContainer>
            </div>
        </Demo>
    );
}

function LayoutsDemo() {
    const [section, setSection] = useState<SettingsSectionId>('profile');
    const [side, setSide] = useState<SettingsSectionId>('notifications');
    return (
        <>
            <Demo name="SideMenuLayout" wide>
                <div className="gallery-frame gallery-fill">
                    <SideMenuLayout
                        menuWidth={200}
                        mobileMenuTitle="Settings"
                        menu={<Menu active={side} onSelect={setSide} />}
                        content={
                            <SectionHeader
                                title={TITLES[side]}
                                subtitle="Content of the chosen section."
                            />
                        }
                    />
                </div>
            </Demo>
            <Demo name="SettingsSideStackLayout" wide>
                <div className="gallery-frame gallery-fill">
                    <SettingsSideStackLayout
                        section={section}
                        setSection={setSection}
                        desktopFallbackSection="profile"
                        settingsPageTitle="Settings"
                        mobileMenuTitle="Settings"
                        menu={<Menu active={section} onSelect={setSection} />}
                        content={
                            <SectionHeader
                                title={TITLES[section]}
                                subtitle="Content of the chosen section."
                            />
                        }
                    />
                </div>
            </Demo>
        </>
    );
}

export function SettingsSectionGallery() {
    return (
        <Section id="settings" title="Settings">
            <HubDemo />
            <NavDemo />
            <SectionDemo />
            <LayoutsDemo />
        </Section>
    );
}
