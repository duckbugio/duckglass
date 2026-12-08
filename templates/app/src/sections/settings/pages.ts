/** The pages of the settings hub (`/settings/:page`). */
export const SETTINGS_PAGES = ['profile', 'notifications', 'billing'] as const;
export type SettingsPageId = (typeof SETTINGS_PAGES)[number];
export const isSettingsPage = (id: string | undefined): id is SettingsPageId =>
    SETTINGS_PAGES.includes(id as SettingsPageId);
