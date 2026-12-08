# Step 1 review: follow-ups not yet done

Fable review of ad43226..3d35594 (2026-12-08). Items 5–9 and 12 went to step 2. Do these after step 2 lands.

## High
1. **Guards miss kvitno's real failures.** Add `glass/no-dom-building` (innerHTML/outerHTML assignment,
   insertAdjacentHTML, document.createElement, dangerouslySetInnerHTML in app code); ban imports of
   `@duckbug/glass-native` and `@tauri-apps/api/{window,webview}` in `app`; add `history.back/pushState/replaceState`
   and `navigation.addEventListener('navigate')` to no-navigation-handlers; class strings `\b(g|dg)-[a-z]` (eslint) and
   `.g-*`/`.dg-*` selectors, any `--g-*`, declaring `--dg-*` other than `--dg-accent[-dark]` (stylelint); any
   `100(d|s|l)?v[hw]`; reads of `--dg-safe-*`, `--dg-nav-*`, `--dg-native-*`; inline styles (100vw, hex on colour props,
   `el.style.position='fixed'`, `setProperty`); `matchMedia('(any-pointer…)')`, `__TAURI_INTERNALS__`, `innerWidth < N`;
   lint `index.html` (postcss-html) or a doctor check.
2. **no-platform-checks forbids the kit's own API** (`isTauriShell`, `useLayoutMedia().isMobile`) and matches bare names.
   Flag sources instead (navigator.*, @tauri-apps/plugin-os, __TAURI*, pointer matchMedia, platform names not imported
   from `@duckbug/glass-ui/platform`); decide whether `/platform` is allowed in apps.
3. **no-raw-controls**: drop `<header>` (keep role="banner"); exempt `<input type="file|hidden">` or ship `FileInput`;
   catch `createElement('button')`.
4. **wry patch can silently not apply.** Pin `tauri = "~2.12.4"` and a guard dep `wry = "=0.57.0"` in the plugin;
   fix ARCHITECTURE §9 ("everything works except live presentations" is wrong: the process aborts); test the git
   `[patch]` path from a scratch app against a file:// git URL with a tag.

## Medium (for step 7, DuckBug wrappers)
10. Unzoned date strings are wall time in the display zone (DuckBug used `new Date(str)`): record as deviation.
    `formatNumber` default locale: DuckBug wrapper pins `ru-RU`. `pt` → pt-PT via `locales`.
11. ARCHITECTURE line on React lint is wrong: DuckBug's Gravity config had neither eslint-plugin-react nor react-hooks.
    Decide `exhaustive-deps` explicitly (warn + max-warnings 0 + no inline disables = unwaivable error).

## Low
- `url(#fade)` reported as hex; `font:` shorthand unchecked; no-dom-instanceof flags app's own `Comment/Text/Document`
  classes (skip bound names); no-chrome-styles flags any string containing "position: fixed".
- `dateTime.startOf('hour')` wrong in the repeated DST hour (use ms arithmetic); `relativeTime` truncates (47h →
  "yesterday"): use calendar-day difference in the display zone, cache RelativeTimeFormat.
- prettier must be a required peer of glass-config; `max-lines` override for `**/locales/**`;
  `projectService` + `allowDefaultProject` for vite.config.ts.
- SDK/crate version-match test; `.github` CI (wry regression, boundary lint) missing.
- Icons: DuckBug has 169 DuckIcons vs 48 drawings — a script to import a Lucide drawing by name for step 7.
- SF Symbols: `bot → cpu` is weak (owner's call; `sparkles`?); `chevron.backward`/`arrow.backward` optional.
