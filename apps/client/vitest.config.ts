import { defineConfig, mergeConfig, type ConfigEnv } from 'vitest/config';
import viteConfig from './vite.config';

// Tests run through the same Vite plugins as the app (JSX runtime, and the
// sigx transforms that server functions and islands rely on).
export default defineConfig(async (env) => {
    const base = typeof viteConfig === 'function'
        ? await (viteConfig as (env: ConfigEnv) => Promise<object> | object)(env)
        : viteConfig;
    return mergeConfig(base as Record<string, unknown>, {
        test: {
            environment: 'happy-dom',
            include: ['src/**/*.test.{ts,tsx}']
        }
    });
});
