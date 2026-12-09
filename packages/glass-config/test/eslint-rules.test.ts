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
        'const a = <Pressable onClick={open}>Open</Pressable>;',
        'const a = <form onSubmit={save} />;',
        {code: 'const a = <div onClick={stop} />;', options: [{allow: ['div[onClick]']}]},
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
        {
            code: 'const a = <header role="banner">Title</header>;',
            errors: [{messageId: 'element'}, {messageId: 'role'}],
        },
        {
            code: 'const a = <header className="intro">Title</header>;',
            errors: [{messageId: 'element'}],
        },
        {code: 'const a = <nav className="tabs" />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <h1>Invoices</h1>;', errors: [{messageId: 'element'}]},
        {code: 'const a = <a href="/x">x</a>;', errors: [{messageId: 'element'}]},
        {code: 'const a = <span onClick={open}>x</span>;', errors: [{messageId: 'handler'}]},
        {code: 'const a = <div onKeyDown={move} />;', errors: [{messageId: 'handler'}]},
        {code: 'const a = <div role="dialog" />;', errors: [{messageId: 'role'}]},
        {
            code: "const a = <nav role={'tablist'} />;",
            errors: [{messageId: 'element'}, {messageId: 'role'}],
        },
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
        "import {useLayoutMedia} from '@duckbugio/glass-ui';\nconst {isMobile} = useLayoutMedia();",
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
        "import {Button} from '@duckbugio/glass-ui';",
        "import {icons} from '@duckbugio/glass-icons';",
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
        'const here = location.href;',
        "text.replace('a', 'b');",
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
        {code: "window.location.href = '/invoices';", errors: [{messageId: 'location'}]},
        {code: "location.href = '/invoices';", errors: [{messageId: 'location'}]},
        {code: 'window.location = next;', errors: [{messageId: 'location'}]},
        {code: "location.assign('/login');", errors: [{messageId: 'location'}]},
        {code: 'window.location.replace(url);', errors: [{messageId: 'location'}]},
        {code: 'document.location.assign(url);', errors: [{messageId: 'location'}]},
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
        "import {Button} from '@duckbugio/glass-ui';",
        "import {useNativeGlassControl} from '@duckbugio/glass-ui/native';",
        "import {invoke} from '@tauri-apps/api/core';",
        {
            code: "import {getCurrentWindow} from '@tauri-apps/api/window';",
            options: [{allow: ['@tauri-apps/api/window']}],
        },
    ],
    invalid: [
        {
            code: "import {mountNavigation} from '@duckbugio/glass-native';",
            errors: [{messageId: 'module'}],
        },
        {
            code: "import {useGlass} from '@duckbugio/glass-native/react';",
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
            code: "import {isTauriShell} from '@duckbugio/glass-ui/platform';",
            errors: [{messageId: 'module'}],
        },
    ],
});

tester.run('no-kit-classes', rules['no-kit-classes'], {
    valid: [
        'const a = <div className="invoice-row" />;',
        "const color = 'var(--dg-accent)';",
        "import {Button} from '@duckbugio/glass-ui';",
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

tester.run('no-router-navigation', rules['no-router-navigation'], {
    valid: [
        "import {useParams, useLocation, useSearchParams} from 'react-router';",
        "import {useNavigation} from '@duckbugio/glass-ui';",
        "import type {RouteObject} from 'react-router';",
    ],
    invalid: [
        {code: "import {useNavigate} from 'react-router';", errors: [{messageId: 'import'}]},
        {
            code: "import {Link, NavLink} from 'react-router-dom';",
            errors: [{messageId: 'import'}, {messageId: 'import'}],
        },
        {code: "import {Navigate as Go} from 'react-router';", errors: [{messageId: 'import'}]},
        {code: "import {redirect} from 'react-router/dom';", errors: [{messageId: 'import'}]},
    ],
});

tester.run('no-inline-style', rules['no-inline-style'], {
    valid: [
        "const a = <div style={{'--dg-fill-accent': color}} />;",
        'const a = <Card style={{width: 200}} />;',
        'const a = <div className="x" />;',
    ],
    invalid: [
        {
            code: 'const a = <nav style={{position: "sticky", bottom: 0}} />;',
            errors: [{messageId: 'style'}],
        },
        {code: 'const a = <div style={{paddingBottom: 96}} />;', errors: [{messageId: 'style'}]},
        {
            code: "const a = <div style={{'--dg-fill-accent': c, zIndex: 9999}} />;",
            errors: [{messageId: 'style'}],
        },
        {code: 'const a = <span style={style} />;', errors: [{messageId: 'style'}]},
    ],
});

tester.run('no-literal-strings', rules['no-literal-strings'], {
    valid: [
        "const a = <Text>{t('invoices.title')}</Text>;",
        "const a = <Text>{id} · {' '}</Text>;",
        "const a = <TextInput placeholder={t('login.email')} />;",
        "const items = [{id: 'open', text: t('invoice.open')}];",
        'const a = <Icon name="x" />;',
    ],
    invalid: [
        {code: 'const a = <Text>Invoices</Text>;', errors: [{messageId: 'text'}]},
        {code: "const a = <Text>{'Sign in'}</Text>;", errors: [{messageId: 'text'}]},
        {
            code: 'const a = <TextInput placeholder="Search invoices" />;',
            errors: [{messageId: 'text'}],
        },
        {code: "const a = <IconButton aria-label={'Close'} />;", errors: [{messageId: 'text'}]},
        {code: "const items = [{id: 'open', text: 'Open'}];", errors: [{messageId: 'text'}]},
    ],
});

const KIT_IMPORT =
    "import {Toolbar, PageTabs, Filters, SearchField, ActionsMenu, HeaderActionGroup, Button, Text} from '@duckbugio/glass-ui/page';\n";

tester.run('toolbar-children', rules['toolbar-children'], {
    valid: [
        `${KIT_IMPORT}const a = <Toolbar><PageTabs value="a" items={[]} aria-label="Views" /><Filters /><SearchField />{busy ? null : <ActionsMenu label="x" items={[]} />}</Toolbar>;`,
        `${KIT_IMPORT}const a = <Toolbar>{ready && <><SearchField /></>}<HeaderActionGroup><ActionsMenu label="x" items={[]} /></HeaderActionGroup></Toolbar>;`,
        // Another Toolbar than the kit's is not checked.
        "import {Toolbar} from './Toolbar';\nconst a = <Toolbar><div /></Toolbar>;",
    ],
    invalid: [
        {
            code: `${KIT_IMPORT}const a = <Toolbar><Button>Add</Button></Toolbar>;`,
            errors: [{messageId: 'child'}],
        },
        {
            code: `${KIT_IMPORT}const a = <Toolbar><div className="tabs" /></Toolbar>;`,
            errors: [{messageId: 'child'}],
        },
        {
            code: `${KIT_IMPORT}const a = <Toolbar>{open ? <Text>Hi</Text> : null}</Toolbar>;`,
            errors: [{messageId: 'child'}],
        },
        {
            code: `${KIT_IMPORT}const a = <Toolbar><HeaderActionGroup><Tabs /></HeaderActionGroup></Toolbar>;`,
            errors: [{messageId: 'child'}],
        },
    ],
});

tester.run('no-kit-classname', rules['no-kit-classname'], {
    valid: [
        'import {Card} from \'@duckbugio/glass-ui\';\nconst a = <Card padding="none"><div className="mine" /></Card>;',
        'import {Card} from \'./Card\';\nconst a = <Card className="x" />;',
        'import type {CardProps} from \'@duckbugio/glass-ui\';\nconst a = <CardProps className="x" />;',
    ],
    invalid: [
        {
            code: 'import {Card} from \'@duckbugio/glass-ui\';\nconst a = <Card className="pad" />;',
            errors: [{messageId: 'prop'}],
        },
        {
            code: "import {Flex} from '@duckbugio/glass-ui';\nconst a = <Flex style={{marginTop: 8}} />;",
            errors: [{messageId: 'prop'}],
        },
        {
            code: 'import {Dialog} from \'@duckbugio/glass-ui\';\nconst a = <Dialog.Footer className="x" />;',
            errors: [{messageId: 'prop'}],
        },
        {
            code: 'import * as Kit from \'@duckbugio/glass-ui\';\nconst a = <Kit.Card className="x" />;',
            errors: [{messageId: 'prop'}],
        },
    ],
});

tester.run('menu-items-builder', rules['menu-items-builder'], {
    valid: [
        {
            code: 'const a = <RowActionsMenu items={items} label="x" />;',
            filename: 'src/debts/DebtRow.tsx',
        },
        {
            code: 'const a = <ActionsMenu items={[payAll.item]} label="x" />;',
            filename: 'src/debts/DebtsPage.tsx',
        },
        {
            code: 'const a = <ActionsMenu items={[{text: \'Export\'}]} label="x" />;',
            filename: 'src/debts/DebtsPage.tsx',
        },
    ],
    invalid: [
        {
            code: 'const a = <RowActionsMenu items={[{text: \'Delete\'}]} label="x" />;',
            filename: 'src/debts/DebtsPage.tsx',
            errors: [{messageId: 'inline'}],
        },
        {
            code: 'const a = <ActionsMenu items={[{text: \'Share\'}, ...rest]} label="x" />;',
            filename: 'src/debts/DebtSheet.tsx',
            errors: [{messageId: 'inline'}],
        },
        {
            code: "const a = <DropdownMenu items={[{text: 'Share'}]} />;",
            filename: 'src/sheets/debt.tsx',
            errors: [{messageId: 'inline'}],
        },
    ],
});
