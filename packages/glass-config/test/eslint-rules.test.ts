import {RuleTester} from '@typescript-eslint/rule-tester';
import {afterAll, describe, it} from 'vitest';

import {plugin} from '../src/eslint/plugin.js';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
    languageOptions: {parserOptions: {ecmaFeatures: {jsx: true}}},
});
const {rules} = plugin;

tester.run('no-raw-controls', rules['no-raw-controls'], {
    valid: [
        'const a = <Button onClick={save}>Save</Button>;',
        'const a = <div role="list"><span /></div>;',
        'const a = <section aria-label="Results" />;',
        'const a = <header className="intro">Title</header>;',
        'const a = <input type="file" accept="image/*" />;',
        'const a = <input type={\'hidden\'} name="token" value={token} />;',
        "const a = document.createElement('canvas');",
        {code: 'const a = <input type="text" />;', options: [{allow: ['input']}]},
    ],
    invalid: [
        {code: 'const a = <button onClick={save}>Save</button>;', errors: [{messageId: 'element'}]},
        {code: 'const a = <input value={v} />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <input type="checkbox" />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <input type={kind} />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <textarea />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <header role="banner">Title</header>;', errors: [{messageId: 'role'}]},
        {code: 'const a = <div role="dialog" />;', errors: [{messageId: 'role'}]},
        {code: "const a = <nav role={'tablist'} />;", errors: [{messageId: 'role'}]},
        {code: 'const a = <div role="button" tabIndex={0} />;', errors: [{messageId: 'role'}]},
        {code: "const b = document.createElement('button');", errors: [{messageId: 'element'}]},
        {code: "const b = React.createElement('input', props);", errors: [{messageId: 'element'}]},
    ],
});

tester.run('no-dom-instanceof', rules['no-dom-instanceof'], {
    valid: [
        'if (isElement(target)) target.focus();',
        'if (error instanceof Error) report(error);',
        'if (value instanceof Map) value.clear();',
        'class Comment {}\nconst own = value instanceof Comment;',
        "import {Text} from './model';\nconst own = value instanceof Text;",
    ],
    invalid: [
        {
            code: 'if (target instanceof HTMLElement) target.focus();',
            errors: [{messageId: 'instanceof'}],
        },
        {code: 'const svg = node instanceof SVGSVGElement;', errors: [{messageId: 'instanceof'}]},
        {code: 'const el = node instanceof window.Element;', errors: [{messageId: 'instanceof'}]},
        {code: 'const n = x instanceof Node;', errors: [{messageId: 'instanceof'}]},
        {code: 'const c = x instanceof Comment;', errors: [{messageId: 'instanceof'}]},
        {
            code: 'const Element = window.Element;\nconst e = x instanceof Element;',
            errors: [{messageId: 'instanceof'}],
        },
    ],
});

tester.run('no-platform-checks', rules['no-platform-checks'], {
    valid: [
        'const options = {isMobile: true};',
        'const language = navigator.language;',
        'const isOpen = useOpen();',
        'type Props = {isTablet?: boolean};',
        // The kit's own API is the sanctioned answer.
        "import {useLayoutMedia} from '@duckbug/glass-ui';\nconst {isMobile} = useLayoutMedia();",
        'const layout = useLayoutMedia();\nif (layout.isMobile) collapse();',
        'if (isTauriShell()) run();',
        'const isMobile = width < 768;',
        "const dark = matchMedia('(prefers-color-scheme: dark)').matches;",
        "const still = window.matchMedia('(prefers-reduced-motion: reduce)');",
        'const half = innerWidth / 2;',
    ],
    invalid: [
        {
            code: 'const ios = /iPhone/.test(navigator.userAgent);',
            errors: [{messageId: 'navigator'}],
        },
        {code: 'const mac = window.navigator.platform;', errors: [{messageId: 'navigator'}]},
        {code: 'if (navigator.maxTouchPoints > 1) run();', errors: [{messageId: 'navigator'}]},
        {code: "import {isIPad} from './platform';", errors: [{messageId: 'name'}]},
        {code: "import {isTauri} from '@tauri-apps/api/core';", errors: [{messageId: 'name'}]},
        {
            code: 'function isTauriShell() {\n    return true;\n}',
            errors: [{messageId: 'name'}],
        },
        {code: 'const isIOS = () => /iP(hone|ad)/.test(ua);', errors: [{messageId: 'name'}]},
        {code: "import {platform} from '@tauri-apps/plugin-os';", errors: [{messageId: 'module'}]},
        {code: 'const shell = window.__TAURI_INTERNALS__;', errors: [{messageId: 'tauri'}]},
        {code: "const shell = '__TAURI__' in window;", errors: [{messageId: 'tauri'}]},
        {code: 'const shell = typeof __TAURI__ !== "undefined";', errors: [{messageId: 'tauri'}]},
        {
            code: "const touch = matchMedia('(any-pointer: coarse)').matches;",
            errors: [{messageId: 'media'}],
        },
        {
            code: "const phone = window.matchMedia('(max-width: 640px)').matches;",
            errors: [{messageId: 'media'}],
        },
        {code: 'const isMobile = innerWidth < 768;', errors: [{messageId: 'size'}]},
        {code: 'if (768 >= window.innerWidth) collapse();', errors: [{messageId: 'size'}]},
    ],
});

tester.run('no-foreign-ui', rules['no-foreign-ui'], {
    valid: [
        "import {Button} from '@duckbug/glass-ui';",
        "import {icons} from '@duckbug/glass-icons';",
        "import lucidity from 'lucidity';",
        {
            code: "import {Gear} from '@gravity-ui/icons';",
            options: [{allow: ['@gravity-ui/icons']}],
        },
    ],
    invalid: [
        {code: "import {Button} from '@gravity-ui/uikit';", errors: [{messageId: 'foreign'}]},
        {code: "import {Search} from 'lucide-react';", errors: [{messageId: 'foreign'}]},
        {code: "import {FaBeer} from 'react-icons/fa';", errors: [{messageId: 'foreign'}]},
        {code: "export {Dialog} from '@radix-ui/react-dialog';", errors: [{messageId: 'foreign'}]},
        {
            code: "const icons = import('@heroicons/react/24/outline');",
            errors: [{messageId: 'foreign'}],
        },
        {code: "const mui = require('@mui/material');", errors: [{messageId: 'foreign'}]},
    ],
});

tester.run('no-navigation-handlers', rules['no-navigation-handlers'], {
    valid: [
        "window.addEventListener('resize', layout);",
        'const a = <Pressable onClick={open} />;',
        'element.onclick = open;',
        'navigate(-1);',
        'router.navigate(path);',
        'list.back();',
    ],
    invalid: [
        {code: "window.addEventListener('popstate', back);", errors: [{messageId: 'handler'}]},
        {
            code: "el.addEventListener('touchstart', swipe, {passive: true});",
            errors: [{messageId: 'handler'}],
        },
        {code: 'window.onpopstate = back;', errors: [{messageId: 'handler'}]},
        {code: 'const a = <div onTouchStart={swipe} />;', errors: [{messageId: 'handler'}]},
        {code: 'history.back();', errors: [{messageId: 'history'}]},
        {code: "window.history.pushState(null, '', url);", errors: [{messageId: 'history'}]},
        {code: "history.replaceState(state, '');", errors: [{messageId: 'history'}]},
        {
            code: "navigation.addEventListener('navigate', intercept);",
            errors: [{messageId: 'handler'}],
        },
        {code: 'navigation.navigate(url);', errors: [{messageId: 'history'}]},
    ],
});

tester.run('no-chrome-styles', rules['no-chrome-styles'], {
    valid: [
        "const style = {position: 'sticky', top: 0};",
        "const width = 'calc(100% - 16px)';",
        "const a = <div style={{width: '100%'}} />;",
        "const a = <div style={{color: 'var(--dg-text-secondary)'}} />;",
        "const help = 'Use position: fixed only in overlays';",
        "el.style.transform = 'translateX(4px)';",
        "const accent = getComputedStyle(root).getPropertyValue('--dg-accent');",
        "const items = {color: 'red'};",
    ],
    invalid: [
        {code: "const a = <div style={{position: 'fixed'}} />;", errors: [{messageId: 'fixed'}]},
        {code: "const pad = 'env(safe-area-inset-bottom)';", errors: [{messageId: 'safeArea'}]},
        {code: 'const h = `calc(100dvh - ${top}px)`;', errors: [{messageId: 'viewport'}]},
        {code: "const a = <div style={{width: '100vw'}} />;", errors: [{messageId: 'viewport'}]},
        {
            code: "const a = <div style={{minHeight: '100dvh'}} />;",
            errors: [{messageId: 'viewport'}],
        },
        {
            code: 'const html = \'<div style="position: fixed; inset: 0"></div>\';',
            errors: [{messageId: 'fixed'}],
        },
        {code: "el.style.position = 'fixed';", errors: [{messageId: 'fixed'}]},
        {
            code: "el.style.cssText = 'position: fixed';",
            errors: [{messageId: 'imperative'}, {messageId: 'fixed'}],
        },
        {
            code: "shell.style.setProperty('--native-tab-inset', inset + 'px');",
            errors: [{messageId: 'imperative'}],
        },
        {
            code: "document.documentElement.style.setProperty('padding-top', '8px');",
            errors: [{messageId: 'imperative'}],
        },
        {code: "const a = <div style={{color: '#fff'}} />;", errors: [{messageId: 'color'}]},
        {
            code: "const a = <div style={{backgroundColor: 'rgb(0 0 0 / 40%)'}} />;",
            errors: [{messageId: 'color'}],
        },
        {code: "el.style.borderColor = '#e8e8ed';", errors: [{messageId: 'color'}]},
        {
            code: "const inset = style.getPropertyValue('--dg-safe-top');",
            errors: [{messageId: 'token'}],
        },
        {
            code: "const a = <div style={{top: 'var(--dg-nav-height)'}} />;",
            errors: [{messageId: 'token'}],
        },
    ],
});

tester.run('no-dom-building', rules['no-dom-building'], {
    valid: [
        'const a = <Row title={title} />;',
        'const text = el.textContent;',
        "const node = React.createElement('div', props);",
        "const html = '<b>bold</b>';",
    ],
    invalid: [
        {code: 'list.innerHTML = rows.join("");', errors: [{messageId: 'html'}]},
        {code: 'el.outerHTML = markup;', errors: [{messageId: 'html'}]},
        {code: "el.insertAdjacentHTML('beforeend', row);", errors: [{messageId: 'html'}]},
        {code: "const div = document.createElement('div');", errors: [{messageId: 'create'}]},
        {
            code: 'const copy = node.ownerDocument.createElement(node.tagName);',
            errors: [{messageId: 'create'}],
        },
        {
            code: "const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');",
            errors: [{messageId: 'create'}],
        },
        {code: "document.write('<p>');", errors: [{messageId: 'html'}]},
        {
            code: 'const a = <div dangerouslySetInnerHTML={{__html: html}} />;',
            errors: [{messageId: 'dangerous'}],
        },
        {
            code: "const props = {dangerouslySetInnerHTML: {__html: ''}};",
            errors: [{messageId: 'dangerous'}],
        },
    ],
});

tester.run('no-chrome-imports', rules['no-chrome-imports'], {
    valid: [
        "import {Button} from '@duckbug/glass-ui';",
        "import {useNativeGlassControl} from '@duckbug/glass-ui/native';",
        "import {invoke} from '@tauri-apps/api/core';",
        {
            code: "import {getCurrentWindow} from '@tauri-apps/api/window';",
            options: [{allow: ['@tauri-apps/api/window']}],
        },
    ],
    invalid: [
        {
            code: "import {mountNavigation} from '@duckbug/glass-native';",
            errors: [{messageId: 'module'}],
        },
        {
            code: "import {useGlass} from '@duckbug/glass-native/react';",
            errors: [{messageId: 'module'}],
        },
        {
            code: "import {getCurrentWindow} from '@tauri-apps/api/window';",
            errors: [{messageId: 'module'}],
        },
        {
            code: "import {getCurrentWebview} from '@tauri-apps/api/webview';",
            errors: [{messageId: 'module'}],
        },
        {
            code: "const w = await import('@tauri-apps/api/webviewWindow');",
            errors: [{messageId: 'module'}],
        },
        {
            code: "import {isTauriShell} from '@duckbug/glass-ui/platform';",
            errors: [{messageId: 'module'}],
        },
    ],
});

tester.run('no-kit-classes', rules['no-kit-classes'], {
    valid: [
        'const a = <div className="invoice-row" />;',
        "const color = 'var(--dg-accent)';",
        "import {Button} from '@duckbug/glass-ui';",
        "const day = 'long-term';",
        "const label = 'img-preview';",
    ],
    invalid: [
        {
            code: 'const a = <div className="g-text g-text_variant_body-1" />;',
            errors: [{messageId: 'class'}],
        },
        {code: "const a = <div className={'row dg-row'} />;", errors: [{messageId: 'class'}]},
        {code: "document.body.classList.add('g-root');", errors: [{messageId: 'class'}]},
        {
            code: "const el = root.querySelector('.dg-sheet > .content');",
            errors: [{messageId: 'class'}],
        },
        {
            code: 'const html = `<span class="g-skeleton">${x}</span>`;',
            errors: [{messageId: 'class'}],
        },
        {code: 'const a = <div className="db-dialog" />;', errors: [{messageId: 'class'}]},
    ],
});
