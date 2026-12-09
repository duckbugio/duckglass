import {defineIcon} from '@duckbugio/glass-icons';

// The app's own icons, for meanings the kit's set has no icon for. Artwork from Lucide (ISC,
// https://lucide.dev/license), drawn with currentColor; `symbol` is the SF Symbol native
// surfaces draw instead. A menu or row uses them as it uses the kit's: `icon: appIcons.history`.

const svg = (body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const appIcons = {
    history: defineIcon({
        name: 'history',
        symbol: 'clock.arrow.circlepath',
        svg: svg(
            '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
        ),
    }),
    bell: defineIcon({
        name: 'bell',
        symbol: 'bell',
        svg: svg(
            '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
        ),
    }),
    creditCard: defineIcon({
        name: 'creditCard',
        symbol: 'creditcard',
        svg: svg('<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M2 10h20"/>'),
    }),
    sliders: defineIcon({
        name: 'sliders',
        symbol: 'slider.horizontal.3',
        svg: svg(
            '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
        ),
    }),
};
