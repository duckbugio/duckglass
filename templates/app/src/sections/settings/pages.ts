import {icons} from '@duckbugio/glass-icons';
import type {GlassIcon} from '@duckbugio/glass-icons';
import {appIcons} from '../../icons';

/** The pages of the settings hub (`/settings/:page`): title key and row icon. */
export const SETTINGS_PAGES = {
    profile: {title: 'settings.profile', icon: icons.user},
    preferences: {title: 'settings.preferences', icon: appIcons.sliders},
    notifications: {title: 'settings.notifications', icon: appIcons.bell},
    billing: {title: 'settings.billing', icon: appIcons.creditCard},
} as const satisfies Record<string, {title: string; icon: GlassIcon}>;
export type SettingsPageId = keyof typeof SETTINGS_PAGES;
export const SETTINGS_PAGE_IDS = Object.keys(SETTINGS_PAGES) as SettingsPageId[];
export const isSettingsPage = (id: string | undefined): id is SettingsPageId =>
    id !== undefined && Object.hasOwn(SETTINGS_PAGES, id);
