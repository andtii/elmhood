import { defineConfig, mergeConfig, type ConfigEnv } from 'vitest/config';
import { Shares } from './testShares.ts';
import viteConfig from './vite.config.ts';

// Tests run through the same Vite plugins as the app (JSX runtime, and the
// sigx transforms that server functions and islands rely on).
export default defineConfig(async (env) => {
    const base = typeof viteConfig === 'function'
        ? await (viteConfig as (env: ConfigEnv) => Promise<object> | object)(env)
        : viteConfig;
    return mergeConfig(base as Record<string, unknown>, {
        test: {
            environment: 'happy-dom',
            include: ['src/**/*.test.{ts,tsx}'],
            sequence: { sequencer: Shares },
            // some play whole games or walk through the town's real data: 4 s on a quiet machine, and a
            // busy one is several times slower. Only something that hangs should fail by the clock
            testTimeout: 30_000
        }
    });
});
