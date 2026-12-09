import {app} from '@duckbugio/glass-config/eslint';

// Every guard of the kit is on: no raw controls, chrome styles, platform checks or navigation
// handlers in an app (docs/ARCHITECTURE.md section 4, "App supplies / shell owns").
export default [{ignores: ['dist/**', 'src-tauri/**', 'scripts/**']}, ...app];
