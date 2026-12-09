import {intl} from '@duckbugio/glass-intl';
import {
    COMPACT_MAX_WIDTH_PX,
    LayoutMediaProvider,
    NavigationProvider,
    SegmentedRadioGroup,
    Select,
    Switch,
    Toaster,
    ToasterComponent,
    ToasterProvider,
    createNavigation,
    useMediaQuery,
} from '@duckbugio/glass-ui';
import {
    type ThemePreference,
    applyTheme,
    setLiquidGlass,
    setTheme,
    useAppearance,
    useResolvedTheme,
} from '@duckbugio/glass-ui/appearance';
import {useLayoutEffect, useState} from 'react';

import {Controls} from './sections/Controls';
import {FiltersSection} from './sections/Filters';
import {Lists} from './sections/Lists';
import {MarkdownSection} from './sections/MarkdownSection';
import {Overlays} from './sections/Overlays';
import {PageFrame} from './sections/PageFrame';
import {Primitives} from './sections/Primitives';
import {SettingsSectionGallery} from './sections/Settings';
import {States} from './sections/States';

const SECTIONS = [
    ['primitives', 'Primitives'],
    ['controls', 'Controls'],
    ['overlays', 'Overlays'],
    ['lists', 'Lists'],
    ['states', 'States'],
    ['filters', 'Filters'],
    ['settings', 'Settings'],
    ['page', 'Page frame'],
    ['markdown', 'Markdown'],
] as const;

// App strings the settings demos read by key (`SettingsSection titleKey`).
intl.register('en', {
    'gallery.settings.profile': 'Profile',
    'gallery.settings.profileHint': 'Your name and photo.',
});

// `?theme=light|dark` pins the theme, for screenshots and links.
const pinned = new URLSearchParams(window.location.search).get('theme');
if (pinned === 'light' || pinned === 'dark' || pinned === 'system') setTheme(pinned);

// The gallery is one page: in-page links move the hash, anything else loads normally.
const navigation = createNavigation((href, options) => {
    if (href.startsWith('#')) {
        window.history[options?.replace ? 'replaceState' : 'pushState'](null, '', href);
        document.getElementById(href.slice(1))?.scrollIntoView();
        return;
    }
    window.location.assign(href);
});

const toaster = new Toaster();

export function App({languages}: {languages: readonly string[]}) {
    const appearance = useAppearance();
    const theme = useResolvedTheme();
    const [language, setLanguage] = useState(intl.getLanguage());
    // The shell decides the layout in an app; the gallery follows the window width.
    const mobile = useMediaQuery(`(max-width: ${COMPACT_MAX_WIDTH_PX}px)`);
    useLayoutEffect(() => {
        applyTheme(theme);
    }, [theme]);
    const changeLanguage = ([next]: string[]) => {
        if (!next) return;
        intl.setLanguage(next);
        setLanguage(next);
    };
    return (
        <NavigationProvider value={navigation}>
            <LayoutMediaProvider isMobileLayout={mobile}>
                <ToasterProvider toaster={toaster}>
                    <header className="gallery-bar">
                        <h1 className="gallery-bar__title">glass-ui gallery</h1>
                        <SegmentedRadioGroup<ThemePreference>
                            value={appearance.theme}
                            onUpdate={setTheme}
                            options={[
                                {value: 'system', content: 'System'},
                                {value: 'light', content: 'Light'},
                                {value: 'dark', content: 'Dark'},
                            ]}
                        />
                        <Switch
                            checked={appearance.liquidGlass}
                            onUpdate={setLiquidGlass}
                            content="Liquid Glass"
                        />
                        <Select
                            aria-label="Language"
                            value={[language]}
                            onUpdate={changeLanguage}
                            options={languages.map((value) => ({
                                value,
                                content: value.toUpperCase(),
                            }))}
                            width={88}
                        />
                    </header>
                    <main className="gallery" key={language}>
                        <nav className="gallery-nav" aria-label="Sections">
                            {SECTIONS.map(([id, title]) => (
                                <a key={id} href={`#${id}`}>
                                    {title}
                                </a>
                            ))}
                        </nav>
                        <Primitives />
                        <Controls />
                        <Overlays />
                        <Lists />
                        <States />
                        <FiltersSection />
                        <SettingsSectionGallery />
                        <PageFrame />
                        <MarkdownSection />
                    </main>
                    <ToasterComponent />
                </ToasterProvider>
            </LayoutMediaProvider>
        </NavigationProvider>
    );
}
