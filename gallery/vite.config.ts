import {defineConfig} from 'vite';

// The gallery renders the built kit (`npm run build -w @duckbugio/glass-ui` first), the way an app
// consumes it. Vite's own transform handles TSX with the automatic JSX runtime.
export default defineConfig({
    server: {port: 5180, strictPort: true},
    preview: {port: 5180, strictPort: true},
});
