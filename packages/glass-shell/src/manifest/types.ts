import type {GlassIcon} from '@duckbugio/glass-icons';
import type {NavigationItem} from '@duckbugio/glass-native';
import {type MenuItem} from '@duckbugio/glass-ui';
import type {SettingsRowIconTone} from '@duckbugio/glass-ui/settings';
import type {ComponentType, ReactNode} from 'react';
import type {Location} from 'react-router';
import type {OverlayProps} from '../chrome/Overlay';

/** A group of sections: one run of the sidebar, one dock on a phone. */
export type NavGroup = {
    id: string;
    /** Heads the group in the phone's menu; the sidebar and the dock show none. */
    title?: () => string;
};

/** What an `IconAnimation.render` component receives. */
export type IconAnimationProps = {
    /** The section's icon, for the still frame. */
    icon: GlassIcon;
    /** The pointer or keyboard focus is on the item. */
    active: boolean;
    /** Grows on every selection, so the animation can replay. */
    replay: number;
    size: number;
};

/**
 * Optional selection motion of a section icon. `render` draws the icon on the web (sidebar,
 * drawer, dock); `native` loads the frames of the native tab bar (iOS). Without it the shell
 * draws the still `GlassIcon` everywhere.
 */
export type IconAnimation = {
    render?: ComponentType<IconAnimationProps>;
    native?: () => Promise<NavigationItem['animation'] | undefined>;
};

export type SectionDef<Id extends string = string> = {
    id: Id;
    group: string;
    /** Called at render, so the language can change. */
    title: () => string;
    /** One short word for the phone's dock, where the title is too long for a tab. */
    shortTitle?: () => string;
    /**
     * Root route of the section. A real href, or a route pattern (`/orgs/:orgId/chats`) when
     * the section lives under runtime state: the pattern then decides which locations belong to
     * the section, and `usePath` gives the href.
     */
    path: string;
    /**
     * Hook; the section's href when it depends on runtime state (the current organisation).
     * Wins over `path` wherever the shell links to the section: sidebar, drawer, dock, native
     * tab, the home redirect at '/' and the error page's "Go home". It runs on every screen,
     * standalone ones and the error page included, outside `inRouter`: it reads the app's own
     * stores only. A route's `parent` takes the state from its own params.
     */
    usePath?: () => string;
    /** SVG + SF Symbol: one artwork on every surface. */
    icon: GlassIcon;
    /** The colour of the section's tile on the page of "More"; neighbours take different ones. */
    iconTone?: SettingsRowIconTone;
    iconAnimation?: IconAnimation;
    /** Default: the pathname is `path` or below it. */
    match?: (location: Pick<Location, 'pathname' | 'search'>) => boolean;
    /** Hook; shown in the sidebar, drawer, dock and native tab. */
    useBadge?: () => number | undefined;
    /**
     * Hook; rights and feature gates. A hidden section leaves the sidebar, drawer and dock; it
     * is not a route guard: its routes still open by URL, so a page checks rights itself.
     */
    useVisible?: () => boolean;
    /**
     * On a phone the section's search docks beside the tab bar (a circle that opens over the
     * keyboard). Default `true`; `false` keeps a page's `SearchField` in its toolbar.
     */
    dockSearch?: boolean;
};

export type AccountSlot = {
    /**
     * The account's label ("Account"): its screen title and dock label. Not a hook: it is read
     * while resolving a screen; called at render so the language can change. The person's name
     * comes from `useAvatar().name`.
     */
    title: () => string;
    /** Hook; the picture (or the initials of `name`). */
    useAvatar: () => {src?: string; name: string};
    /**
     * For an app without profile pictures: this icon stands for the account in the dock, the
     * sidebar and the account card instead of the picture or the initials.
     */
    icon?: GlassIcon;
    /** A quiet second line under the title in the sidebar (an email, a plan). Hook. */
    useSubtitle?: () => string | undefined;
    /** The account's settings hub. */
    path: string;
    /** Hook; the desktop sidebar popup under the account card. */
    useMenu?: () => MenuItem[];
    /**
     * Content of the app's own under the account card, in the desktop popup and the phone's
     * account sheet, above the `useMenu` items: what a flat list cannot hold (a switcher with
     * pictures and drag sorting). Mounted only while the popup is open, on every device; `close`
     * closes it. A dialog it opens keeps its state outside this component (an app store), since
     * the popup closes on the press that opens it and takes the component along.
     */
    menu?: ComponentType<{close: () => void}>;
    /**
     * For an account whose picture and name are a workspace's (an organisation): the phone's menu
     * then shows the two apart. The workspace is a capsule at the leading edge that opens `menu`
     * in a sheet called `title`; the person is a round picture at the trailing one, with the
     * account card and the `useMenu` items. The desktop popup's card shows the person too. Needs `menu`.
     */
    workspace?: {
        title: () => string;
        /** Hook; the person's own picture (or the initials of `name`). */
        usePerson: () => {src?: string; name: string};
        /** Hook; a quiet second line under the workspace on the page of "More" (its plan). */
        useSubtitle?: () => string | undefined;
    };
};

export type SignedOut = {
    /** Hook; the visitor is signed out. */
    useSignedOut: () => boolean;
    /** Where a signed-out visitor of a shell route goes; `returnTo` is the full href. */
    redirect: (returnTo: string) => string;
    /**
     * Hook; the session is still being decided (a restore in flight, a retry offered). While it
     * returns something truthy the shell keeps the URL and shows the loading fallback, or the
     * node returned (a retry screen); it neither redirects nor mounts the page.
     */
    usePending?: () => ReactNode;
};

export type GlassManifest<SectionId extends string = string> = {
    /**
     * Sidebar header, window and document title. `useSubtitle` (hook) adds a live part after
     * the name in the window and document title (the current organisation).
     */
    app: {name: string; mark?: ReactNode; useSubtitle?: () => string | undefined};
    /** Order = sidebar order; one group = one dock on a phone. */
    groups: NavGroup[];
    sections: SectionDef<SectionId>[];
    /**
     * The phone's tabs when they stay the same on every screen: these sections, then "More", a
     * page (`/more`) that lists every other section and the account. Those sections open over
     * the screen they were opened from, with Back; each tab returns to where it was left. The
     * account's `useMenu` stays the sidebar's: the account's own page signs the person out. There
     * is no drawer, and a page's search stays in its header. Without it the dock is the active
     * group.
     */
    dock?: NoInfer<SectionId>[];
    /** The app's own at the end of the page of "Menu": groups, a sheet, a floating menu. */
    more?: ComponentType;
    /** Places the app's own rows of "Menu" (pages that are no section) around those of `group`. */
    moreRows?: ComponentType<{group: string; children: ReactNode}>;
    /** Section id opened at '/'. */
    home: NoInfer<SectionId>;
    /** Avatar entry closing the first group. */
    account?: AccountSlot;
    signedOut?: SignedOut;
    /**
     * Rare desktop extras above the account in the sidebar (web and macOS). Not in the phone
     * drawer, whose foot is the account alone (DuckBug's Do Not Disturb and keep-awake live
     * here and are desktop-only too); a phone reaches the same things from a settings page.
     */
    sidebarFooter?: ComponentType<{collapsed: boolean}>;
    /**
     * Floating app UI over every signed-in screen (a call pill, a mini player): a layer on the
     * page that stays put while a Back swipe or the drawer moves the shell, above the web dock,
     * below the drawer, sheets and dialogs; the native tab bar and header of an iPhone are system
     * views above every web layer, so the component keeps inside `insets`. It receives the
     * content rect and the room the chrome takes, so it places itself without shell selectors or
     * `position: fixed`; the layer lets presses through, its controls set `pointer-events: auto`.
     * Under a sheet or a settings layer it reads the covered page's location.
     */
    overlay?: ComponentType<OverlayProps>;
    /**
     * The phone's menu drawer and the header button that opens it (default `true`). `false` for
     * an app whose dock already holds every destination: the root screens then lead with nothing.
     */
    phoneMenu?: boolean;
    /**
     * A horizontal swipe across a phone's root screen moves to the dock tab beside it (default
     * `false`). The system's own apps switch tabs by tapping only, and the swipe competes with
     * every other horizontal gesture on the page; turn it on only for a dock whose tabs are read
     * one after another, like pages.
     */
    tabSwipe?: boolean;
};
