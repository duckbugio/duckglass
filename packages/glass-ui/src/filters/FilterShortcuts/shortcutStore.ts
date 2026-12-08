import {createContext} from 'react';
import type {FilterShortcut, Snapshot} from './shortcutConfig';

export type SavedShortcut = FilterShortcut & {scope: string};

/** A scope older clients still write to; its shortcuts mean the given fields implicitly. */
export type LegacyShortcutScope = {scope: string; filters: Snapshot};

/** What the app's store reports about the saved shortcuts of one scope. */
export type SavedShortcuts = {
    saved: SavedShortcut[];
    loadStatus: 'pending' | 'success' | 'error';
    refresh: () => Promise<unknown>;
    saving: boolean;
    failed: boolean;
    /** Resolves `false` when saving failed. */
    saveShortcut: (item: FilterShortcut & {scope?: string}) => Promise<boolean>;
    remove: (item: SavedShortcut) => Promise<void>;
};

/**
 * The app's hook for saved shortcuts. `scope` is the kit's key for one filter strip
 * (`JSON.stringify(config.scope)`); the app adds whatever owns them (an account, a team)
 * and keeps them where it likes. The hook is called once per mounted menu, always the same one.
 */
export type UseSavedShortcuts = (scope: string, legacy?: LegacyShortcutScope) => SavedShortcuts;

/** Supplies saved shortcuts; without it, `FilterShortcuts` renders nothing. */
export const FilterShortcutStoreContext = createContext<UseSavedShortcuts | null>(null);
