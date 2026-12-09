import {glass} from '@duckbugio/glass-config/vite';
import {defineConfig} from 'vite';
import theme from './src/theme.json' with {type: 'json'};

// The preset paints the shell canvas and the theme before the bundle loads, scales text with
// Dynamic Type in the iOS bundle, keeps one copy of React and the kit, and serves what
// `tauri dev` expects (port 5173, TAURI_DEV_HOST on a device).
export default defineConfig({plugins: [glass({theme})]});
