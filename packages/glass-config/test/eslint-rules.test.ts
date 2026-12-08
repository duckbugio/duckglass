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
        {code: 'const a = <input type="file" />;', options: [{allow: ['input']}]},
    ],
    invalid: [
        {code: 'const a = <button onClick={save}>Save</button>;', errors: [{messageId: 'element'}]},
        {code: 'const a = <input value={v} />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <textarea />;', errors: [{messageId: 'element'}]},
        {code: 'const a = <header>Title</header>;', errors: [{messageId: 'element'}]},
        {code: 'const a = <div role="dialog" />;', errors: [{messageId: 'role'}]},
        {code: "const a = <nav role={'tablist'} />;", errors: [{messageId: 'role'}]},
        {code: 'const a = <div role="button" tabIndex={0} />;', errors: [{messageId: 'role'}]},
    ],
});

tester.run('no-dom-instanceof', rules['no-dom-instanceof'], {
    valid: [
        'if (isElement(target)) target.focus();',
        'if (error instanceof Error) report(error);',
        'if (value instanceof Map) value.clear();',
    ],
    invalid: [
        {
            code: 'if (target instanceof HTMLElement) target.focus();',
            errors: [{messageId: 'instanceof'}],
        },
        {code: 'const svg = node instanceof SVGSVGElement;', errors: [{messageId: 'instanceof'}]},
        {code: 'const el = node instanceof window.Element;', errors: [{messageId: 'instanceof'}]},
        {code: 'const n = x instanceof Node;', errors: [{messageId: 'instanceof'}]},
    ],
});

tester.run('no-platform-checks', rules['no-platform-checks'], {
    valid: [
        'const options = {isMobile: true};',
        'const language = navigator.language;',
        'const isOpen = useOpen();',
        'type Props = {isTablet?: boolean};',
    ],
    invalid: [
        {
            code: 'const ios = /iPhone/.test(navigator.userAgent);',
            errors: [{messageId: 'navigator'}],
        },
        {code: 'const mac = window.navigator.platform;', errors: [{messageId: 'navigator'}]},
        {code: 'if (navigator.maxTouchPoints > 1) run();', errors: [{messageId: 'navigator'}]},
        {code: "import {isIPad} from './platform';", errors: [{messageId: 'name'}]},
        {code: 'if (isTauriShell()) run();', errors: [{messageId: 'name'}]},
        {code: 'if (platform.isIOS) run();', errors: [{messageId: 'name'}]},
        {code: 'const isMobile = width < 768;', errors: [{messageId: 'name'}]},
        {code: "if (detectPlatform() === 'ios') run();", errors: [{messageId: 'name'}]},
        {code: "import {platform} from '@tauri-apps/plugin-os';", errors: [{messageId: 'module'}]},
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
    ],
    invalid: [
        {code: "window.addEventListener('popstate', back);", errors: [{messageId: 'handler'}]},
        {
            code: "el.addEventListener('touchstart', swipe, {passive: true});",
            errors: [{messageId: 'handler'}],
        },
        {code: 'window.onpopstate = back;', errors: [{messageId: 'handler'}]},
        {code: 'const a = <div onTouchStart={swipe} />;', errors: [{messageId: 'handler'}]},
    ],
});

tester.run('no-chrome-styles', rules['no-chrome-styles'], {
    valid: [
        "const style = {position: 'sticky', top: 0};",
        "const width = 'calc(100% - 16px)';",
        "const a = <div style={{width: '100%'}} />;",
    ],
    invalid: [
        {code: "const a = <div style={{position: 'fixed'}} />;", errors: [{messageId: 'fixed'}]},
        {code: "const pad = 'env(safe-area-inset-bottom)';", errors: [{messageId: 'safeArea'}]},
        {code: 'const h = `calc(100dvh - ${top}px)`;', errors: [{messageId: 'viewport'}]},
        {code: "const css = 'position: fixed; inset: 0';", errors: [{messageId: 'fixed'}]},
    ],
});
