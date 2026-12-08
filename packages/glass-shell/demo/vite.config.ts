import {fileURLToPath} from 'node:url';

import {defineConfig} from 'vite';

// The demo renders the example app from the shell's sources and the built kit
// (`npm run build -w @duckbug/glass-ui` first), the way an app consumes it.
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    server: {port: 5181, strictPort: true},
    preview: {port: 5181, strictPort: true},
});
