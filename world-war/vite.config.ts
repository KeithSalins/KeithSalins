import { defineConfig } from 'vite';
/** Relative base: the build runs from any folder or static host. */
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 }, server: { host: true } });
