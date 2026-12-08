/** A single value of the “hub” of the settings list in the URL (mobile master, on the desktop is replaced by the first section). */
export const SETTINGS_NAVIGATION_HUB = 'hub' as const;

export type SettingsNavigationHub = typeof SETTINGS_NAVIGATION_HUB;

export function isSettingsHubSection(section: string): section is SettingsNavigationHub {
    return section === SETTINGS_NAVIGATION_HUB;
}
