import { defineConfig } from 'vitest/config';
/** Whole matches are simulated in some tests, so slow machines need room. */
export default defineConfig({ test: { testTimeout: 120000 } });
